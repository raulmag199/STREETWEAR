from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Header, Query, Request, Response as FResponse, Cookie
from fastapi.responses import Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import requests
import stripe
import bcrypt
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Emergent Object Storage
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = os.environ.get("APP_NAME", "streetwear-studio")
storage_key: Optional[str] = None

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def init_storage() -> Optional[str]:
    """Call ONCE at startup. Returns a session-scoped storage_key."""
    global storage_key
    if storage_key:
        return storage_key
    if not EMERGENT_KEY:
        logger.warning("EMERGENT_LLM_KEY missing; storage disabled")
        return None
    try:
        resp = requests.post(
            f"{STORAGE_URL}/init",
            json={"emergent_key": EMERGENT_KEY},
            timeout=30,
        )
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        logger.info("Object storage initialized")
        return storage_key
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
        return None


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=500, detail="Storage unavailable")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    if resp.status_code == 403:
        # Refresh key once and retry
        globals()["storage_key"] = None
        key = init_storage()
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=120,
        )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str) -> tuple[bytes, str]:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=500, detail="Storage unavailable")
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key},
        timeout=60,
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# Create the main app without a prefix
app = FastAPI(title="VOID/LAB Streetwear Studio API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ----- Models -----
class Product(BaseModel):
    id: str
    name: str
    slug: str  # tshirt | hoodie
    base_price: float
    description: str
    sides: List[str]  # ["front"] or ["front", "back"]


class DesignTransform(BaseModel):
    left: float = 0
    top: float = 0
    scaleX: float = 1
    scaleY: float = 1
    angle: float = 0


class CartItemCreate(BaseModel):
    session_id: str
    product_slug: str  # tshirt | hoodie
    color: str  # hex color
    size: str  # S | M | L | XL | XXL
    quantity: int = 1
    design_path: Optional[str] = None  # storage path
    design_filename: Optional[str] = None
    design_side: str = "front"
    transform: Optional[DesignTransform] = None
    preview_data: Optional[str] = None  # base64 png of final canvas (optional)
    source_design_id: Optional[str] = None  # SavedDesign.id this item was built from (licensing)
    referral_code: Optional[str] = None  # affiliate code that drove this add-to-cart


class CartItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    session_id: str
    product_slug: str
    product_name: str
    color: str
    size: str
    quantity: int
    unit_price: float
    design_path: Optional[str] = None
    design_filename: Optional[str] = None
    design_side: str = "front"
    transform: Optional[DesignTransform] = None
    preview_data: Optional[str] = None
    source_design_id: Optional[str] = None
    design_owner_id: Optional[str] = None
    referral_code: Optional[str] = None
    created_at: str


class UploadResponse(BaseModel):
    path: str
    filename: str
    size: int
    url: str


# ----- Product catalog (seed data, persisted to db.products on first run) -----
SEED_PRODUCTS: List[Product] = [
    Product(
        id="p_tshirt",
        name="ESSENTIAL TEE",
        slug="tshirt",
        base_price=39.00,
        description="240gsm heavyweight cotton. Oversized boxy fit. Blank canvas for your art.",
        sides=["front", "back"],
    ),
    Product(
        id="p_longsleeve",
        name="OVERSIZED LONGSLEEVE",
        slug="longsleeve",
        base_price=49.00,
        description="260gsm brushed cotton. Extended cuffs. Runs boxy through the torso.",
        sides=["front", "back"],
    ),
    Product(
        id="p_hoodie",
        name="CONCRETE HOODIE",
        slug="hoodie",
        base_price=79.00,
        description="400gsm brushed fleece. Kangaroo pocket. Cropped shoulder line.",
        sides=["front", "back"],
    ),
    Product(
        id="p_pants",
        name="TACTICAL PANTS",
        slug="pants",
        base_price=69.00,
        description="320gsm ripstop. Elastic waist, tapered leg, two-tone stitching.",
        sides=["front", "back"],
    ),
]


async def _seed_products_if_empty() -> None:
    count = await db.products.count_documents({})
    if count == 0:
        await db.products.insert_many([p.model_dump() for p in SEED_PRODUCTS])


async def _get_product(slug: str) -> Optional[dict]:
    return await db.products.find_one({"slug": slug}, {"_id": 0})


# ----- Affiliate codes -----
AFFILIATE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I ambiguity


async def _gen_unique_affiliate_code() -> str:
    import secrets
    for _ in range(20):
        code = "".join(secrets.choice(AFFILIATE_ALPHABET) for _ in range(7))
        if not await db.users.find_one({"affiliate_code": code}, {"_id": 0}):
            return code
    return uuid.uuid4().hex[:8].upper()


async def _ensure_affiliate_code(user_id: str) -> str:
    """Backfill affiliate_code for users created before this feature existed."""
    doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if doc and doc.get("affiliate_code"):
        return doc["affiliate_code"]
    code = await _gen_unique_affiliate_code()
    await db.users.update_one({"user_id": user_id}, {"$set": {"affiliate_code": code}})
    return code


# ----- Routes -----
@api_router.get("/")
async def root():
    return {"message": "VOID/LAB API online", "storage": bool(storage_key)}


@api_router.get("/products", response_model=List[Product])
async def list_products():
    docs = await db.products.find({}, {"_id": 0}).sort("name", 1).to_list(500)
    return docs


@api_router.get("/products/{slug}", response_model=Product)
async def get_product(slug: str):
    product = await _get_product(slug)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


# ----- Reviews (star rating + comment) -----
class ReviewCreate(BaseModel):
    product_slug: str
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=2000)


class Review(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    product_slug: str
    user_id: str
    user_name: str
    user_picture: Optional[str] = None
    rating: int
    comment: str = ""
    created_at: str
    updated_at: str


class ReviewSummary(BaseModel):
    product_slug: str
    average: float
    count: int
    breakdown: Dict[str, int]  # "1".."5" -> count


@api_router.post("/reviews", response_model=Review)
async def create_review(payload: ReviewCreate, request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Sign in to leave a review")
    product = await _get_product(payload.product_slug)
    if not product:
        raise HTTPException(status_code=404, detail="Unknown product")

    now = datetime.now(timezone.utc).isoformat()
    existing = await db.reviews.find_one(
        {"product_slug": payload.product_slug, "user_id": user.user_id}, {"_id": 0}
    )
    if existing:
        await db.reviews.update_one(
            {"id": existing["id"]},
            {"$set": {
                "rating": payload.rating,
                "comment": payload.comment.strip(),
                "user_name": user.name,
                "user_picture": user.picture,
                "updated_at": now,
            }},
        )
        doc = await db.reviews.find_one({"id": existing["id"]}, {"_id": 0})
        return doc

    review = Review(
        id=str(uuid.uuid4()),
        product_slug=payload.product_slug,
        user_id=user.user_id,
        user_name=user.name,
        user_picture=user.picture,
        rating=payload.rating,
        comment=payload.comment.strip(),
        created_at=now,
        updated_at=now,
    )
    await db.reviews.insert_one(review.model_dump())
    return review


@api_router.get("/reviews", response_model=List[Review])
async def list_reviews(product_slug: str = Query(...)):
    docs = await db.reviews.find(
        {"product_slug": product_slug}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    return docs


@api_router.get("/reviews/summary", response_model=ReviewSummary)
async def reviews_summary(product_slug: str = Query(...)):
    docs = await db.reviews.find({"product_slug": product_slug}, {"_id": 0, "rating": 1}).to_list(5000)
    breakdown = {str(i): 0 for i in range(1, 6)}
    for d in docs:
        breakdown[str(d["rating"])] = breakdown.get(str(d["rating"]), 0) + 1
    count = len(docs)
    average = round(sum(d["rating"] for d in docs) / count, 2) if count else 0.0
    return {"product_slug": product_slug, "average": average, "count": count, "breakdown": breakdown}


@api_router.delete("/reviews/{review_id}")
async def delete_review(review_id: str, request: Request, x_admin_token: Optional[str] = Header(default=None)):
    user = await get_current_user(request)
    doc = await db.reviews.find_one({"id": review_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Review not found")
    is_owner = user and user.user_id == doc["user_id"]
    if not is_owner:
        await _check_admin(request, x_admin_token)
    await db.reviews.delete_one({"id": review_id})
    return {"ok": True}


@api_router.get("/admin/reviews", response_model=List[Review])
async def admin_list_reviews(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    docs = await db.reviews.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


# ----- Cookie consent preferences -----
# Stores what each visitor (by session_id — anon id or logged-in user_id) has
# consented to. `analytics`/`advertising` gate whether those scripts load.
# `do_not_sell` implements the CCPA "Do Not Sell or Share My Personal
# Information" opt-out signal. This endpoint only ever records the user's own
# choice for their own session_id — it is not a mechanism for exporting or
# transmitting any user's data to a third party.
class ConsentPreferences(BaseModel):
    session_id: str
    analytics: bool = False
    advertising: bool = False
    do_not_sell: bool = False


class ConsentRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    session_id: str
    necessary: bool = True
    analytics: bool = False
    advertising: bool = False
    do_not_sell: bool = False
    updated_at: str


@api_router.put("/consent", response_model=ConsentRecord)
async def set_consent(payload: ConsentPreferences):
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "session_id": payload.session_id,
        "necessary": True,
        "analytics": payload.analytics,
        "advertising": payload.advertising,
        "do_not_sell": payload.do_not_sell,
        "updated_at": now,
    }
    await db.consents.update_one({"session_id": payload.session_id}, {"$set": doc}, upsert=True)
    return doc


@api_router.get("/consent", response_model=ConsentRecord)
async def get_consent(session_id: str = Query(...)):
    doc = await db.consents.find_one({"session_id": session_id}, {"_id": 0})
    if not doc:
        return {
            "session_id": session_id,
            "necessary": True,
            "analytics": False,
            "advertising": False,
            "do_not_sell": False,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    return doc


ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"}
MAX_UPLOAD_SIZE = 8 * 1024 * 1024  # 8 MB


@api_router.post("/uploads/design", response_model=UploadResponse)
async def upload_design(file: UploadFile = File(...), session_id: str = Query(...)):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail=f"Unsupported type: {file.content_type}")
    data = await file.read()
    if len(data) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds 8 MB limit")

    ext = (file.filename or "img").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "png"
    path = f"{APP_NAME}/designs/{session_id}/{uuid.uuid4().hex}.{ext}"

    result = put_object(path, data, file.content_type)

    doc = {
        "id": str(uuid.uuid4()),
        "session_id": session_id,
        "storage_path": result["path"],
        "original_filename": file.filename,
        "content_type": file.content_type,
        "size": result["size"],
        "is_deleted": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.designs.insert_one(doc)

    return UploadResponse(
        path=result["path"],
        filename=file.filename or "design",
        size=result["size"],
        url=f"/api/uploads/file/{result['path']}",
    )


@api_router.get("/uploads/file/{path:path}")
async def serve_file(path: str):
    record = await db.designs.find_one({"storage_path": path, "is_deleted": False})
    if not record:
        raise HTTPException(status_code=404, detail="File not found")
    data, content_type = get_object(path)
    return Response(
        content=data,
        media_type=record.get("content_type", content_type),
        headers={"Cache-Control": "public, max-age=3600"},
    )


@api_router.post("/cart", response_model=CartItem)
async def add_to_cart(item: CartItemCreate):
    product = await _get_product(item.product_slug)
    if not product:
        raise HTTPException(status_code=400, detail="Unknown product")
    if item.size not in {"S", "M", "L", "XL", "XXL"}:
        raise HTTPException(status_code=400, detail="Invalid size")

    design_owner_id = None
    if item.source_design_id:
        src = await db.designs_saved.find_one({"id": item.source_design_id}, {"_id": 0})
        # Only attach an owner if the design is explicitly licensed for resale
        # and it belongs to someone other than the buyer.
        if src and src.get("licensed_for_resale") and src.get("session_id") != item.session_id:
            design_owner_id = src["session_id"]

    cart_item = CartItem(
        id=str(uuid.uuid4()),
        session_id=item.session_id,
        product_slug=item.product_slug,
        product_name=product["name"],
        color=item.color,
        size=item.size,
        quantity=max(1, item.quantity),
        unit_price=product["base_price"],
        design_path=item.design_path,
        design_filename=item.design_filename,
        design_side=item.design_side,
        transform=item.transform,
        preview_data=item.preview_data,
        source_design_id=item.source_design_id,
        design_owner_id=design_owner_id,
        referral_code=(item.referral_code or "").strip().upper() or None,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    await db.cart_items.insert_one(cart_item.model_dump())
    return cart_item


@api_router.get("/cart", response_model=List[CartItem])
async def list_cart(session_id: str = Query(...)):
    items = await db.cart_items.find(
        {"session_id": session_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return items


@api_router.delete("/cart/{item_id}")
async def delete_cart_item(item_id: str, session_id: str = Query(...)):
    result = await db.cart_items.delete_one({"id": item_id, "session_id": session_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Item not found")
    return {"ok": True}


@api_router.delete("/cart")
async def clear_cart(session_id: str = Query(...)):
    await db.cart_items.delete_many({"session_id": session_id})
    return {"ok": True}


# ---------- Saved Designs (Closet) & Share ----------
class TextLayer(BaseModel):
    id: str
    text: str
    fontFamily: str = "Anton"
    fill: str = "#ffffff"
    fontSize: float = 48
    left: float = 240
    top: float = 280
    scaleX: float = 1
    scaleY: float = 1
    angle: float = 0


class SavedDesignCreate(BaseModel):
    session_id: str
    title: Optional[str] = None
    product_slug: str
    color: str
    size: str
    view: str = "front"
    design_path: Optional[str] = None
    design_filename: Optional[str] = None
    transform: Optional[DesignTransform] = None
    texts: List[TextLayer] = []
    preview_data: Optional[str] = None


class SavedDesign(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    session_id: str
    title: str
    product_slug: str
    product_name: str
    color: str
    size: str
    view: str
    design_path: Optional[str] = None
    design_filename: Optional[str] = None
    transform: Optional[DesignTransform] = None
    texts: List[TextLayer] = []
    preview_data: Optional[str] = None
    share_id: Optional[str] = None
    is_public: bool = False
    licensed_for_resale: bool = False
    created_at: str
    updated_at: str


class PublicDesign(BaseModel):
    id: str
    share_id: str
    title: str
    product_slug: str
    product_name: str
    color: str
    size: str
    view: str
    design_path: Optional[str] = None
    design_filename: Optional[str] = None
    transform: Optional[DesignTransform] = None
    texts: List[TextLayer] = []
    preview_data: Optional[str] = None
    licensed_for_resale: bool = False
    created_at: str


@api_router.post("/designs", response_model=SavedDesign)
async def save_design(payload: SavedDesignCreate):
    product = await _get_product(payload.product_slug)
    if not product:
        raise HTTPException(status_code=400, detail="Unknown product")
    if payload.size not in {"S", "M", "L", "XL", "XXL"}:
        raise HTTPException(status_code=400, detail="Invalid size")

    now = datetime.now(timezone.utc).isoformat()
    design = SavedDesign(
        id=str(uuid.uuid4()),
        session_id=payload.session_id,
        title=payload.title or f"{product['name']} · {now[:10]}",
        product_slug=payload.product_slug,
        product_name=product["name"],
        color=payload.color,
        size=payload.size,
        view=payload.view,
        design_path=payload.design_path,
        design_filename=payload.design_filename,
        transform=payload.transform,
        texts=payload.texts or [],
        preview_data=payload.preview_data,
        share_id=None,
        is_public=False,
        licensed_for_resale=False,
        created_at=now,
        updated_at=now,
    )
    await db.designs_saved.insert_one(design.model_dump())
    return design


class DesignLicenseUpdate(BaseModel):
    session_id: str
    licensed_for_resale: bool


@api_router.patch("/designs/{design_id}/license", response_model=SavedDesign)
async def set_design_license(design_id: str, payload: DesignLicenseUpdate, request: Request):
    """Designer opts a specific design in/out of resale. Only the owner (an
    authenticated user whose session_id == user_id) can grant this, since
    resale requires a payable identity for commissions."""
    doc = await db.designs_saved.find_one({"id": design_id, "session_id": payload.session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    if payload.licensed_for_resale:
        user = await get_current_user(request)
        if not user or user.user_id != payload.session_id:
            raise HTTPException(
                status_code=403,
                detail="Debes iniciar sesión con tu cuenta para autorizar la reventa de este diseño",
            )
    await db.designs_saved.update_one(
        {"id": design_id, "session_id": payload.session_id},
        {"$set": {
            "licensed_for_resale": payload.licensed_for_resale,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    return await db.designs_saved.find_one({"id": design_id, "session_id": payload.session_id}, {"_id": 0})


@api_router.get("/designs", response_model=List[SavedDesign])
async def list_designs(session_id: str = Query(...)):
    items = await db.designs_saved.find(
        {"session_id": session_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(200)
    return items


@api_router.get("/designs/share/{share_id}", response_model=PublicDesign)
async def get_public_design(share_id: str):
    doc = await db.designs_saved.find_one(
        {"share_id": share_id, "is_public": True}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return {
        "id": doc["id"],
        "share_id": doc["share_id"],
        "title": doc.get("title", "Untitled"),
        "licensed_for_resale": doc.get("licensed_for_resale", False),
        "product_slug": doc["product_slug"],
        "product_name": doc.get("product_name", ""),
        "color": doc["color"],
        "size": doc["size"],
        "view": doc.get("view", "front"),
        "design_path": doc.get("design_path"),
        "design_filename": doc.get("design_filename"),
        "transform": doc.get("transform"),
        "texts": doc.get("texts", []),
        "preview_data": doc.get("preview_data"),
        "created_at": doc.get("created_at", ""),
    }


@api_router.get("/designs/{design_id}", response_model=SavedDesign)
async def get_design(design_id: str, session_id: str = Query(...)):
    doc = await db.designs_saved.find_one(
        {"id": design_id, "session_id": session_id}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return doc


@api_router.delete("/designs/{design_id}")
async def delete_design(design_id: str, session_id: str = Query(...)):
    result = await db.designs_saved.delete_one(
        {"id": design_id, "session_id": session_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


@api_router.post("/designs/{design_id}/share")
async def share_design(design_id: str, session_id: str = Query(...)):
    doc = await db.designs_saved.find_one(
        {"id": design_id, "session_id": session_id}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")

    share_id = doc.get("share_id") or uuid.uuid4().hex[:10]
    await db.designs_saved.update_one(
        {"id": design_id, "session_id": session_id},
        {"$set": {
            "share_id": share_id,
            "is_public": True,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    return {"share_id": share_id}


# ---------- Orders & Admin ----------
ADMIN_TOKEN_ENV = os.environ.get("ADMIN_TOKEN", "")


class OrderContact(BaseModel):
    full_name: str
    email: str
    address: str
    city: str
    country: str


class OrderItem(BaseModel):
    product_slug: str
    product_name: str
    size: str
    color: str
    quantity: int
    unit_price: float
    design_path: Optional[str] = None
    design_filename: Optional[str] = None
    design_side: str = "front"
    transform: Optional[DesignTransform] = None
    preview_data: Optional[str] = None
    source_design_id: Optional[str] = None
    design_owner_id: Optional[str] = None
    commission_rate: Optional[float] = None
    commission_amount: Optional[float] = None


class Order(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    session_id: str
    contact: OrderContact
    items: List[OrderItem]
    total: float
    status: str = "new"
    referral_code: Optional[str] = None
    created_at: str


class CheckoutCreate(BaseModel):
    session_id: str
    contact: OrderContact


DESIGN_COMMISSION_RATE = 0.21            # organic resale of a licensed design
DESIGN_COMMISSION_RATE_AFFILIATE = 0.38  # sale attributed to the designer's own affiliate link


async def _build_order_items_with_commissions(items_docs: List[dict], referral_code: Optional[str]) -> List["OrderItem"]:
    items: List[OrderItem] = []
    for it in items_docs:
        design_owner_id = it.get("design_owner_id")
        commission_rate = None
        commission_amount = None
        if design_owner_id:
            owner = await db.users.find_one({"user_id": design_owner_id}, {"_id": 0})
            owner_code = (owner or {}).get("affiliate_code")
            is_affiliate_sale = bool(referral_code) and bool(owner_code) and referral_code == owner_code
            commission_rate = DESIGN_COMMISSION_RATE_AFFILIATE if is_affiliate_sale else DESIGN_COMMISSION_RATE
            commission_amount = round(it.get("unit_price", 0) * it.get("quantity", 1) * commission_rate, 2)
        items.append(OrderItem(
            product_slug=it["product_slug"],
            product_name=it.get("product_name", it["product_slug"]),
            size=it["size"],
            color=it["color"],
            quantity=it.get("quantity", 1),
            unit_price=it.get("unit_price", 0),
            design_path=it.get("design_path"),
            design_filename=it.get("design_filename"),
            design_side=it.get("design_side", "front"),
            transform=it.get("transform"),
            preview_data=it.get("preview_data"),
            source_design_id=it.get("source_design_id"),
            design_owner_id=design_owner_id,
            commission_rate=commission_rate,
            commission_amount=commission_amount,
        ))
    return items


async def _record_commissions(order: "Order", stripe_charge_id: Optional[str] = None) -> None:
    """Create a commission ledger entry per commissionable item and attempt an
    automatic Stripe Connect transfer if the designer has payouts enabled."""
    for idx, item in enumerate(order.items):
        if not item.design_owner_id or not item.commission_amount:
            continue
        owner = await db.users.find_one({"user_id": item.design_owner_id}, {"_id": 0})
        commission_id = str(uuid.uuid4())
        commission_doc = {
            "id": commission_id,
            "order_id": order.id,
            "item_index": idx,
            "recipient_user_id": item.design_owner_id,
            "product_slug": item.product_slug,
            "source_design_id": item.source_design_id,
            "sale_amount": round(item.unit_price * item.quantity, 2),
            "rate": item.commission_rate,
            "commission_amount": item.commission_amount,
            "attribution": "affiliate" if item.commission_rate == DESIGN_COMMISSION_RATE_AFFILIATE else "organic",
            "referral_code": order.referral_code,
            "status": "pending",
            "stripe_transfer_id": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        connect_id = (owner or {}).get("stripe_connect_account_id")
        charges_enabled = (owner or {}).get("stripe_connect_charges_enabled")
        if connect_id and charges_enabled and stripe_charge_id:
            try:
                transfer_kwargs = {
                    "amount": _cents(item.commission_amount),
                    "currency": "usd",
                    "destination": connect_id,
                    "transfer_group": order.id,
                    "source_transaction": stripe_charge_id,
                }
                transfer = stripe.Transfer.create(**transfer_kwargs)
                commission_doc["status"] = "paid"
                commission_doc["stripe_transfer_id"] = transfer.id
            except stripe.error.StripeError as e:
                logger.warning(f"Stripe transfer failed for commission {commission_id}: {e}")
        await db.commissions.insert_one(commission_doc)


@api_router.post("/checkout", response_model=Order)
async def checkout(payload: CheckoutCreate):
    items_docs = await db.cart_items.find(
        {"session_id": payload.session_id}, {"_id": 0}
    ).to_list(500)
    if not items_docs:
        raise HTTPException(status_code=400, detail="Cart is empty")

    referral_code = next((it.get("referral_code") for it in items_docs if it.get("referral_code")), None)
    items = await _build_order_items_with_commissions(items_docs, referral_code)
    total = round(sum(i.unit_price * i.quantity for i in items), 2)

    order = Order(
        id=str(uuid.uuid4()),
        session_id=payload.session_id,
        contact=payload.contact,
        items=items,
        total=total,
        status="new",
        referral_code=referral_code,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    await db.orders.insert_one(order.model_dump())
    await db.cart_items.delete_many({"session_id": payload.session_id})
    # No Stripe charge on this manual path, so commissions land as "pending" for manual payout.
    await _record_commissions(order)
    return order


async def _check_admin(request: Request, x_admin_token: Optional[str]) -> None:
    """Grants admin access if EITHER:
    - x_admin_token matches the static ADMIN_TOKEN env var, OR
    - the request has a valid session cookie for a user with is_admin=True.
    """
    if ADMIN_TOKEN_ENV and x_admin_token and x_admin_token == ADMIN_TOKEN_ENV:
        return
    user = await get_current_user(request)
    if user:
        doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0})
        if doc and doc.get("is_admin"):
            return
    raise HTTPException(status_code=401, detail="Invalid admin credentials")


class AdminLogin(BaseModel):
    token: str


@api_router.post("/admin/login")
async def admin_login(payload: AdminLogin):
    if not ADMIN_TOKEN_ENV:
        raise HTTPException(status_code=500, detail="Admin token not configured")
    if payload.token != ADMIN_TOKEN_ENV:
        raise HTTPException(status_code=401, detail="Invalid admin token")
    return {"ok": True}


@api_router.get("/admin/orders", response_model=List[Order])
async def admin_list_orders(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    docs = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api_router.patch("/admin/orders/{order_id}")
async def admin_update_order(
    order_id: str,
    request: Request,
    status: str = Query(...),
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    if status not in {"new", "in_production", "shipped", "cancelled"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    result = await db.orders.update_one({"id": order_id}, {"$set": {"status": status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"ok": True}


class AdminOrderEdit(BaseModel):
    contact: Optional[OrderContact] = None
    items: Optional[List[OrderItem]] = None
    status: Optional[str] = None


@api_router.put("/admin/orders/{order_id}", response_model=Order)
async def admin_edit_order(
    order_id: str,
    payload: AdminOrderEdit,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    existing = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Order not found")

    update: Dict[str, Any] = {}
    if payload.contact is not None:
        update["contact"] = payload.contact.model_dump()
    if payload.items is not None:
        items = [i.model_dump() for i in payload.items]
        update["items"] = items
        update["total"] = round(sum(i["unit_price"] * i["quantity"] for i in items), 2)
    if payload.status is not None:
        if payload.status not in {"new", "in_production", "shipped", "cancelled"}:
            raise HTTPException(status_code=400, detail="Invalid status")
        update["status"] = payload.status

    if update:
        await db.orders.update_one({"id": order_id}, {"$set": update})
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return doc


@api_router.delete("/admin/orders/{order_id}")
async def admin_delete_order(
    order_id: str,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    result = await db.orders.delete_one({"id": order_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"ok": True}


@api_router.get("/admin/stats")
async def admin_stats(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    total_orders = await db.orders.count_documents({})
    total_designs = await db.designs_saved.count_documents({})
    total_uploads = await db.designs.count_documents({"is_deleted": False})
    revenue_agg = await db.orders.aggregate(
        [{"$group": {"_id": None, "sum": {"$sum": "$total"}}}]
    ).to_list(1)
    revenue = revenue_agg[0]["sum"] if revenue_agg else 0
    return {
        "total_orders": total_orders,
        "total_designs": total_designs,
        "total_uploads": total_uploads,
        "revenue": round(revenue, 2),
    }


# ---------- Admin: Users ----------
class AdminUser(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    is_admin: bool = False
    created_at: Optional[str] = None
    last_login: Optional[str] = None


@api_router.get("/admin/users", response_model=List[AdminUser])
async def admin_list_users(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    docs = await db.users.find(
        {}, {"_id": 0, "password_hash": 0}
    ).sort("created_at", -1).to_list(1000)
    return docs


class AdminUserEdit(BaseModel):
    is_admin: bool


@api_router.patch("/admin/users/{user_id}")
async def admin_update_user(
    user_id: str,
    payload: AdminUserEdit,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    result = await db.users.update_one({"user_id": user_id}, {"$set": {"is_admin": payload.is_admin}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True}


@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(
    user_id: str,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    result = await db.users.delete_one({"user_id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await db.user_sessions.delete_many({"user_id": user_id})
    return {"ok": True}


# ---------- Admin: Products ----------
class AdminProductEdit(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    base_price: Optional[float] = None
    description: Optional[str] = None
    sides: Optional[List[str]] = None


class AdminProductCreate(BaseModel):
    name: str
    slug: str
    base_price: float
    description: str = ""
    sides: List[str] = ["front", "back"]


@api_router.get("/admin/products", response_model=List[Product])
async def admin_list_products(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    docs = await db.products.find({}, {"_id": 0}).sort("name", 1).to_list(500)
    return docs


@api_router.post("/admin/products", response_model=Product)
async def admin_create_product(
    payload: AdminProductCreate,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    existing = await db.products.find_one({"slug": payload.slug}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=409, detail="Slug already exists")
    product = Product(
        id=f"p_{uuid.uuid4().hex[:10]}",
        name=payload.name,
        slug=payload.slug,
        base_price=payload.base_price,
        description=payload.description,
        sides=payload.sides,
    )
    await db.products.insert_one(product.model_dump())
    return product


@api_router.put("/admin/products/{product_id}", response_model=Product)
async def admin_update_product(
    product_id: str,
    payload: AdminProductEdit,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    existing = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Product not found")
    update = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if update:
        await db.products.update_one({"id": product_id}, {"$set": update})
    doc = await db.products.find_one({"id": product_id}, {"_id": 0})
    return doc


@api_router.delete("/admin/products/{product_id}")
async def admin_delete_product(
    product_id: str,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    result = await db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"ok": True}


# ---------- Admin: Designs (uploads + saved/closet designs) ----------
@api_router.get("/admin/designs")
async def admin_list_uploaded_designs(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    docs = await db.designs.find(
        {"is_deleted": False}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    return docs


@api_router.delete("/admin/designs/{design_id}")
async def admin_delete_uploaded_design(
    design_id: str,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    result = await db.designs.update_one({"id": design_id}, {"$set": {"is_deleted": True}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Design not found")
    return {"ok": True}


@api_router.get("/admin/saved-designs", response_model=List[SavedDesign])
async def admin_list_saved_designs(request: Request, x_admin_token: Optional[str] = Header(default=None)):
    await _check_admin(request, x_admin_token)
    docs = await db.designs_saved.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api_router.delete("/admin/saved-designs/{design_id}")
async def admin_delete_saved_design(
    design_id: str,
    request: Request,
    x_admin_token: Optional[str] = Header(default=None),
):
    await _check_admin(request, x_admin_token)
    result = await db.designs_saved.delete_one({"id": design_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Design not found")
    return {"ok": True}


# ---------- Google Auth (Emergent Managed) ----------
EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"
SESSION_COOKIE = "session_token"


class AuthUser(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    is_admin: bool = False
    affiliate_code: Optional[str] = None


async def get_current_user(request: Request) -> Optional[AuthUser]:
    """Read the session_token cookie (or Authorization: Bearer). Returns None if not logged in."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        auth = request.headers.get("authorization", "")
        if auth.lower().startswith("bearer "):
            token = auth.split(" ", 1)[1].strip()
    if not token:
        return None
    doc = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not doc:
        return None
    expires_at = doc.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        return None
    user = await db.users.find_one({"user_id": doc["user_id"]}, {"_id": 0})
    if not user:
        return None
    if not user.get("affiliate_code"):
        user["affiliate_code"] = await _ensure_affiliate_code(user["user_id"])
    return AuthUser(**{k: user[k] for k in ("user_id", "email", "name", "picture", "is_admin", "affiliate_code") if k in user})


def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


async def _start_session(user_id: str, response: FResponse) -> None:
    """Create a session_token for user_id, persist it, and set the httpOnly cookie."""
    now = datetime.now(timezone.utc)
    session_token = uuid.uuid4().hex
    expires_at = now + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": now.isoformat(),
    })
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_token,
        max_age=7 * 24 * 3600,
        expires=int(expires_at.timestamp()),
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
    )


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    name: str = Field(min_length=1)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


@api_router.post("/auth/register")
async def auth_register(payload: RegisterRequest, response: FResponse):
    existing = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    now = datetime.now(timezone.utc)
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    affiliate_code = await _gen_unique_affiliate_code()
    await db.users.insert_one({
        "user_id": user_id,
        "email": payload.email.lower(),
        "name": payload.name,
        "picture": None,
        "password_hash": _hash_password(payload.password),
        "is_admin": False,
        "affiliate_code": affiliate_code,
        "stripe_connect_account_id": None,
        "stripe_connect_charges_enabled": False,
        "created_at": now.isoformat(),
        "last_login": now.isoformat(),
    })
    await _start_session(user_id, response)
    return {"user_id": user_id, "email": payload.email.lower(), "name": payload.name, "picture": None, "is_admin": False, "affiliate_code": affiliate_code}


@api_router.post("/auth/login")
async def auth_login(payload: LoginRequest, response: FResponse):
    user = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if not user or not user.get("password_hash") or not _verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"last_login": datetime.now(timezone.utc).isoformat()}},
    )
    await _start_session(user["user_id"], response)
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user.get("name"),
        "picture": user.get("picture"),
        "is_admin": user.get("is_admin", False),
        "affiliate_code": user.get("affiliate_code") or await _ensure_affiliate_code(user["user_id"]),
    }


class SessionExchange(BaseModel):
    session_id: str
    prev_session_id: Optional[str] = None  # anonymous localStorage owner id to migrate


@api_router.post("/auth/session")
async def auth_session(payload: SessionExchange, response: FResponse):
    """Called by frontend AuthCallback with the session_id fragment from Emergent."""
    resp = requests.get(
        EMERGENT_AUTH_URL,
        headers={"X-Session-ID": payload.session_id},
        timeout=15,
    )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session id")
    data = resp.json()
    email = data["email"]

    # Upsert user by email — do not create duplicates
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    now = datetime.now(timezone.utc)
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": data.get("name", existing.get("name")),
                      "picture": data.get("picture", existing.get("picture")),
                      "last_login": now.isoformat()}},
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": data.get("name", email.split("@")[0]),
            "picture": data.get("picture"),
            "is_admin": False,
            "affiliate_code": await _gen_unique_affiliate_code(),
            "stripe_connect_account_id": None,
            "stripe_connect_charges_enabled": False,
            "created_at": now.isoformat(),
            "last_login": now.isoformat(),
        })

    # Persist session
    session_token = data["session_token"]
    expires_at = now + timedelta(days=7)
    await db.user_sessions.update_one(
        {"session_token": session_token},
        {"$set": {
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at.isoformat(),
            "created_at": now.isoformat(),
        }},
        upsert=True,
    )

    # Migrate anonymous data belonging to prev_session_id → user_id
    if payload.prev_session_id and payload.prev_session_id != user_id:
        for coll in ("cart_items", "designs_saved", "orders", "designs"):
            await db[coll].update_many(
                {"session_id": payload.prev_session_id},
                {"$set": {"session_id": user_id}},
            )

    # Set httpOnly cookie (7 days). Cross-subdomain safe for preview.
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_token,
        max_age=7 * 24 * 3600,
        expires=int(expires_at.timestamp()),
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
    )

    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {
        "user_id": user_id,
        "email": email,
        "name": data.get("name"),
        "picture": data.get("picture"),
        "is_admin": (user_doc or {}).get("is_admin", False),
        "affiliate_code": (user_doc or {}).get("affiliate_code") or await _ensure_affiliate_code(user_id),
    }


@api_router.get("/auth/me")
async def auth_me(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


@api_router.post("/auth/logout")
async def auth_logout(request: Request, response: FResponse):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie(key=SESSION_COOKIE, path="/", samesite="none", secure=True)
    return {"ok": True}


# ---------- Stripe Checkout (claimable sandbox) ----------
stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")


class StripeCheckoutRequest(BaseModel):
    session_id: str  # owner id (localStorage anon id OR user_id)
    origin_url: str
    contact: OrderContact


def _cents(amount: float) -> int:
    return int(round(amount * 100))


@api_router.post("/payments/checkout")
async def create_stripe_checkout(payload: StripeCheckoutRequest):
    cart_docs = await db.cart_items.find(
        {"session_id": payload.session_id}, {"_id": 0}
    ).to_list(500)
    if not cart_docs:
        raise HTTPException(status_code=400, detail="Cart is empty")

    line_items = []
    for it in cart_docs:
        product = await _get_product(it["product_slug"])
        if not product:
            continue
        # Server-side authoritative pricing
        unit_amount = _cents(product["base_price"])
        name = f"{product['name']} · {it['size']} · {it['color']}"
        if it.get("design_filename"):
            name += f" · custom"
        line_items.append({
            "price_data": {
                "currency": "usd",
                "unit_amount": unit_amount,
                "product_data": {
                    "name": name[:120],
                    "metadata": {
                        "product_slug": product["slug"],
                        "size": it["size"],
                        "color": it["color"],
                    },
                },
            },
            "quantity": max(1, it.get("quantity", 1)),
        })

    if not line_items:
        raise HTTPException(status_code=400, detail="No valid line items")

    order_id = str(uuid.uuid4())
    success_url = f"{payload.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{payload.origin_url}/payment/cancel"

    session = stripe.checkout.Session.create(
        mode="payment",
        line_items=line_items,
        success_url=success_url,
        cancel_url=cancel_url,
        customer_email=payload.contact.email,
        automatic_tax={"enabled": True},
        billing_address_collection="required",
        shipping_address_collection={"allowed_countries": [
            "US", "CA", "GB", "ES", "FR", "DE", "IT", "PT", "NL", "BE",
            "MX", "AR", "CL", "CO", "AU", "JP", "BR", "IE", "CH", "AT",
        ]},
        metadata={
            "order_id": order_id,
            "session_id": payload.session_id,
            "buyer_name": payload.contact.full_name,
            "buyer_city": payload.contact.city,
            "buyer_country": payload.contact.country,
        },
    )

    referral_code = next((it.get("referral_code") for it in cart_docs if it.get("referral_code")), None)
    now = datetime.now(timezone.utc).isoformat()
    # Insert payment_transactions BEFORE redirect (playbook)
    await db.payment_transactions.insert_one({
        "session_id": session.id,
        "checkout_session_id": session.id,
        "app_session_id": payload.session_id,
        "order_id": order_id,
        "contact": payload.contact.model_dump(),
        "cart_snapshot": cart_docs,
        "referral_code": referral_code,
        "amount": sum(li["price_data"]["unit_amount"] * li["quantity"] for li in line_items) / 100,
        "currency": "usd",
        "status": "initiated",
        "payment_status": "pending",
        "created_at": now,
        "updated_at": now,
    })

    return {"checkout_url": session.url, "session_id": session.id}


async def _finalize_order(txn: dict) -> Optional[str]:
    """Idempotently create the Order in db.orders from a paid payment_transaction."""
    if txn.get("order_finalized"):
        return txn.get("order_id")

    order_id = txn.get("order_id") or str(uuid.uuid4())
    referral_code = txn.get("referral_code")
    order_items = await _build_order_items_with_commissions(txn.get("cart_snapshot", []), referral_code)
    contact = txn.get("contact") or {}
    order_doc = {
        "id": order_id,
        "session_id": txn.get("app_session_id", ""),
        "contact": contact,
        "items": [i.model_dump() for i in order_items],
        "total": float(txn.get("amount", 0)),
        "status": "new",
        "payment_status": "paid",
        "referral_code": referral_code,
        "stripe_session_id": txn.get("checkout_session_id"),
        "created_at": txn.get("created_at") or datetime.now(timezone.utc).isoformat(),
    }
    # Idempotent upsert
    result = await db.orders.update_one({"id": order_id}, {"$setOnInsert": order_doc}, upsert=True)
    # Clear the buyer's cart
    if txn.get("app_session_id"):
        await db.cart_items.delete_many({"session_id": txn["app_session_id"]})

    # Only pay commissions the first time this order is created (avoid double-transfers)
    if result.upserted_id is not None:
        charge_id = None
        payment_intent_id = txn.get("stripe_payment_intent_id")
        if payment_intent_id:
            try:
                pi = stripe.PaymentIntent.retrieve(payment_intent_id)
                charge_id = pi.get("latest_charge") if isinstance(pi, dict) else pi.latest_charge
            except stripe.error.StripeError as e:
                logger.warning(f"Could not retrieve charge for commission transfer: {e}")
        order = Order(
            id=order_id,
            session_id=order_doc["session_id"],
            contact=OrderContact(**contact) if contact else OrderContact(full_name="", email="", address="", city="", country=""),
            items=order_items,
            total=order_doc["total"],
            status="new",
            referral_code=referral_code,
            created_at=order_doc["created_at"],
        )
        await _record_commissions(order, stripe_charge_id=charge_id)

    # Mark txn as finalized
    await db.payment_transactions.update_one(
        {"checkout_session_id": txn["checkout_session_id"]},
        {"$set": {"order_finalized": True, "updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    return order_id


@api_router.get("/payments/status/{session_id}")
async def payment_status(session_id: str):
    txn = await db.payment_transactions.find_one({"checkout_session_id": session_id}, {"_id": 0})
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")

    # Poll Stripe if still pending (fallback if webhook delayed)
    if txn.get("payment_status") != "paid":
        try:
            s = stripe.checkout.Session.retrieve(session_id)
            if s.payment_status == "paid" or s.status == "complete":
                await db.payment_transactions.update_one(
                    {"checkout_session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {
                        "status": "completed",
                        "payment_status": "paid",
                        "stripe_payment_intent_id": s.payment_intent,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }},
                )
                txn = await db.payment_transactions.find_one(
                    {"checkout_session_id": session_id}, {"_id": 0}
                )
        except stripe.error.StripeError:
            pass

    order_id = None
    if txn.get("payment_status") == "paid":
        order_id = await _finalize_order(txn)

    return {
        "session_id": session_id,
        "status": txn.get("status"),
        "payment_status": txn.get("payment_status"),
        "order_id": order_id,
        "amount": txn.get("amount"),
    }


@api_router.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")

    obj = event["data"]["object"]
    t = event["type"]

    if t == "checkout.session.completed":
        await db.payment_transactions.update_one(
            {"checkout_session_id": obj["id"], "payment_status": {"$ne": "paid"}},
            {"$set": {
                "status": "completed",
                "payment_status": obj.get("payment_status", "paid"),
                "stripe_payment_intent_id": obj.get("payment_intent"),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }},
        )
        txn = await db.payment_transactions.find_one({"checkout_session_id": obj["id"]}, {"_id": 0})
        if txn and txn.get("payment_status") == "paid":
            await _finalize_order(txn)
    elif t == "checkout.session.async_payment_succeeded":
        await db.payment_transactions.update_one(
            {"checkout_session_id": obj["id"]},
            {"$set": {"payment_status": "paid", "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
        txn = await db.payment_transactions.find_one({"checkout_session_id": obj["id"]}, {"_id": 0})
        if txn:
            await _finalize_order(txn)
    elif t == "checkout.session.async_payment_failed":
        await db.payment_transactions.update_one(
            {"checkout_session_id": obj["id"]},
            {"$set": {"status": "failed", "payment_status": "failed",
                      "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
    elif t == "checkout.session.expired":
        await db.payment_transactions.update_one(
            {"checkout_session_id": obj["id"]},
            {"$set": {"status": "expired", "payment_status": "expired",
                      "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
    elif t == "charge.refunded":
        await db.payment_transactions.update_one(
            {"stripe_payment_intent_id": obj.get("payment_intent")},
            {"$set": {"status": "refunded", "payment_status": "refunded",
                      "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
    return {"status": "ok"}


# ---------- Affiliate program & Stripe Connect payouts ----------
FRONTEND_ORIGIN = os.environ.get("FRONTEND_ORIGIN", "")


async def _require_user(request: Request) -> "AuthUser":
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


@api_router.get("/affiliate/me")
async def affiliate_me(request: Request):
    """Returns the caller's affiliate code, referral link, Connect payout status
    and lifetime/pending earnings."""
    user = await _require_user(request)
    doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0}) or {}
    code = doc.get("affiliate_code") or await _ensure_affiliate_code(user.user_id)
    base = FRONTEND_ORIGIN or ""
    referral_link = f"{base}?ref={code}" if base else f"?ref={code}"

    pending = 0.0
    paid = 0.0
    async for c in db.commissions.find({"recipient_user_id": user.user_id}, {"_id": 0}):
        if c.get("status") == "paid":
            paid += c.get("commission_amount", 0)
        else:
            pending += c.get("commission_amount", 0)

    return {
        "affiliate_code": code,
        "referral_link": referral_link,
        "stripe_connect_onboarded": bool(doc.get("stripe_connect_charges_enabled")),
        "stripe_connect_account_id": doc.get("stripe_connect_account_id"),
        "pending_earnings": round(pending, 2),
        "paid_earnings": round(paid, 2),
    }


@api_router.get("/affiliate/earnings")
async def affiliate_earnings(request: Request):
    user = await _require_user(request)
    docs = await db.commissions.find(
        {"recipient_user_id": user.user_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    return docs


class ConnectOnboardRequest(BaseModel):
    return_url: str
    refresh_url: str


@api_router.post("/affiliate/connect/onboard")
async def connect_onboard(payload: ConnectOnboardRequest, request: Request):
    """Creates (or reuses) a Stripe Connect Express account for the current
    user and returns an onboarding link."""
    user = await _require_user(request)
    doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0}) or {}
    account_id = doc.get("stripe_connect_account_id")

    if not account_id:
        try:
            account = stripe.Account.create(
                type="express",
                email=user.email,
                capabilities={"transfers": {"requested": True}},
                business_type="individual",
                metadata={"user_id": user.user_id},
            )
        except stripe.error.StripeError as e:
            raise HTTPException(status_code=502, detail=f"No se pudo crear la cuenta de Stripe: {e}")
        account_id = account.id
        await db.users.update_one(
            {"user_id": user.user_id},
            {"$set": {"stripe_connect_account_id": account_id}},
        )

    try:
        link = stripe.AccountLink.create(
            account=account_id,
            return_url=payload.return_url,
            refresh_url=payload.refresh_url,
            type="account_onboarding",
        )
    except stripe.error.StripeError as e:
        raise HTTPException(status_code=502, detail=f"No se pudo generar el enlace de onboarding: {e}")

    return {"onboarding_url": link.url, "stripe_connect_account_id": account_id}


@api_router.get("/affiliate/connect/refresh")
async def connect_refresh(request: Request):
    """Call after the user returns from Stripe onboarding to sync payout status."""
    user = await _require_user(request)
    doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0}) or {}
    account_id = doc.get("stripe_connect_account_id")
    if not account_id:
        return {"stripe_connect_onboarded": False}
    try:
        account = stripe.Account.retrieve(account_id)
    except stripe.error.StripeError as e:
        raise HTTPException(status_code=502, detail=f"No se pudo verificar la cuenta: {e}")
    charges_enabled = bool(account.get("charges_enabled")) if isinstance(account, dict) else bool(account.charges_enabled)
    await db.users.update_one(
        {"user_id": user.user_id},
        {"$set": {"stripe_connect_charges_enabled": charges_enabled}},
    )
    return {"stripe_connect_onboarded": charges_enabled}


@api_router.get("/admin/commissions")
async def admin_commissions(request: Request, x_admin_token: Optional[str] = Header(None)):
    await _check_admin(request, x_admin_token)
    docs = await db.commissions.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


# Include router (must be AFTER all @api_router endpoint declarations)
app.include_router(api_router)

import re as _re

_cors_env = os.environ.get('CORS_ORIGINS', '*')
_cors_list = [o.strip() for o in _cors_env.split(',') if o.strip()]
_cors_kwargs = {
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if _cors_list == ["*"]:
    # Cookie auth requires a reflected origin (not "*"). Reflect any origin.
    _cors_kwargs["allow_origin_regex"] = ".*"
else:
    _cors_kwargs["allow_origins"] = _cors_list

app.add_middleware(CORSMiddleware, **_cors_kwargs)


@app.on_event("startup")
async def startup():
    init_storage()
    await _seed_products_if_empty()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
