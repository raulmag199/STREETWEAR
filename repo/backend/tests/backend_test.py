"""Backend API tests for VOID/LAB Streetwear Studio."""
import os
import io
import struct
import zlib
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://studio-rebuild-6.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


def make_png(size=8):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    raw = b""
    for _ in range(size):
        raw += b"\x00" + b"\xff\x00\x00" * size
    idat = zlib.compress(raw)
    return sig + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


# ---------- Root & storage ----------
def test_root_storage_true():
    r = requests.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("storage") is True


# ---------- Products ----------
def test_list_products():
    r = requests.get(f"{API}/products")
    assert r.status_code == 200
    slugs = {p["slug"]: p for p in r.json()}
    assert slugs["tshirt"]["base_price"] == 39.0
    assert slugs["hoodie"]["base_price"] == 79.0


def test_get_product_invalid_404():
    r = requests.get(f"{API}/products/invalid")
    assert r.status_code == 404


# ---------- Uploads ----------
def test_upload_and_fetch_design():
    session_id = f"TEST_{uuid.uuid4().hex[:8]}"
    files = {"file": ("test.png", io.BytesIO(make_png()), "image/png")}
    r = requests.post(f"{API}/uploads/design", params={"session_id": session_id}, files=files, timeout=60)
    assert r.status_code == 200, r.text
    data = r.json()
    r2 = requests.get(f"{BASE_URL}{data['url']}", timeout=30)
    assert r2.status_code == 200
    assert len(r2.content) == data["size"]


def test_upload_unsupported_type():
    files = {"file": ("evil.exe", io.BytesIO(b"MZ"), "application/octet-stream")}
    r = requests.post(f"{API}/uploads/design", params={"session_id": "TEST"}, files=files)
    assert r.status_code == 400


# ---------- Cart ----------
@pytest.fixture
def session_id():
    return f"TEST_{uuid.uuid4().hex[:10]}"


def test_cart_full_flow(session_id):
    payload = {"session_id": session_id, "product_slug": "tshirt", "color": "#000000",
               "size": "M", "quantity": 2, "design_side": "front"}
    r = requests.post(f"{API}/cart", json=payload)
    assert r.status_code == 200
    item_id = r.json()["id"]
    r = requests.get(f"{API}/cart", params={"session_id": session_id})
    assert any(i["id"] == item_id for i in r.json())
    r = requests.delete(f"{API}/cart/{item_id}", params={"session_id": session_id})
    assert r.status_code == 200


def test_cart_invalid_product(session_id):
    r = requests.post(f"{API}/cart", json={"session_id": session_id, "product_slug": "bogus", "color": "#000", "size": "M"})
    assert r.status_code == 400


def test_cart_invalid_size(session_id):
    r = requests.post(f"{API}/cart", json={"session_id": session_id, "product_slug": "tshirt", "color": "#000", "size": "ZZ"})
    assert r.status_code == 400


# ---------- Saved Designs (Closet) ----------
def _design_payload(session_id, **over):
    p = {
        "session_id": session_id,
        "product_slug": "tshirt",
        "color": "#ff0000",
        "size": "M",
        "view": "front",
        "texts": [{"id": "t1", "text": "HELLO", "fontFamily": "Anton", "fill": "#ffffff"}],
    }
    p.update(over)
    return p


def test_save_design_creates_valid_object(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id))
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["id"] and d["session_id"] == session_id
    assert d["product_name"] == "ESSENTIAL TEE"
    assert d["title"]
    assert d["size"] == "M"
    assert isinstance(d["texts"], list) and d["texts"][0]["text"] == "HELLO"
    assert d["is_public"] is False


def test_save_design_invalid_product(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id, product_slug="bogus"))
    assert r.status_code == 400


def test_save_design_invalid_size(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id, size="ZZ"))
    assert r.status_code == 400


def test_list_designs_session_isolation(session_id):
    # create 2 for this session
    ids = []
    for _ in range(2):
        r = requests.post(f"{API}/designs", json=_design_payload(session_id))
        ids.append(r.json()["id"])
    r = requests.get(f"{API}/designs", params={"session_id": session_id})
    assert r.status_code == 200
    lst = r.json()
    got_ids = [d["id"] for d in lst]
    for i in ids:
        assert i in got_ids
    # sorted desc by created_at
    times = [d["created_at"] for d in lst]
    assert times == sorted(times, reverse=True)
    # other session isolation
    other = f"TEST_{uuid.uuid4().hex[:8]}"
    r2 = requests.get(f"{API}/designs", params={"session_id": other})
    assert r2.status_code == 200
    assert all(d["id"] not in ids for d in r2.json())


def test_get_design_ownership(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id))
    did = r.json()["id"]
    r = requests.get(f"{API}/designs/{did}", params={"session_id": session_id})
    assert r.status_code == 200 and r.json()["id"] == did
    # wrong session -> 404
    r = requests.get(f"{API}/designs/{did}", params={"session_id": "TEST_wrong"})
    assert r.status_code == 404


def test_delete_design(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id))
    did = r.json()["id"]
    r = requests.delete(f"{API}/designs/{did}", params={"session_id": session_id})
    assert r.status_code == 200
    r = requests.get(f"{API}/designs/{did}", params={"session_id": session_id})
    assert r.status_code == 404
    # delete non-existent
    r = requests.delete(f"{API}/designs/nonexistent", params={"session_id": session_id})
    assert r.status_code == 404


# ---------- Share ----------
def test_share_idempotent_and_public_view(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id, color="#00ff00"))
    did = r.json()["id"]
    r1 = requests.post(f"{API}/designs/{did}/share", params={"session_id": session_id})
    assert r1.status_code == 200
    sid1 = r1.json()["share_id"]
    assert sid1
    # second call reuses
    r2 = requests.post(f"{API}/designs/{did}/share", params={"session_id": session_id})
    assert r2.status_code == 200
    assert r2.json()["share_id"] == sid1

    # public view accessible without session_id
    pub = requests.get(f"{API}/designs/share/{sid1}")
    assert pub.status_code == 200, pub.text
    pdata = pub.json()
    assert pdata["share_id"] == sid1
    assert "session_id" not in pdata
    assert pdata["product_slug"] == "tshirt"
    assert pdata["color"] == "#00ff00"


def test_share_not_found():
    r = requests.get(f"{API}/designs/share/doesnotexist999")
    assert r.status_code == 404


def test_share_wrong_session(session_id):
    r = requests.post(f"{API}/designs", json=_design_payload(session_id))
    did = r.json()["id"]
    r = requests.post(f"{API}/designs/{did}/share", params={"session_id": "TEST_wrong"})
    assert r.status_code == 404


# ========= Iteration 3: Products expanded, Checkout, Admin =========
ADMIN_TOKEN = "voidlab-admin-2026"


def test_products_all_four():
    r = requests.get(f"{API}/products")
    assert r.status_code == 200
    slugs = {p["slug"]: p for p in r.json()}
    assert set(slugs) >= {"tshirt", "longsleeve", "hoodie", "pants"}
    assert slugs["tshirt"]["base_price"] == 39.0
    assert slugs["longsleeve"]["base_price"] == 49.0
    assert slugs["hoodie"]["base_price"] == 79.0
    assert slugs["pants"]["base_price"] == 69.0


def _add_cart(sid, slug="pants", size="M"):
    r = requests.post(f"{API}/cart", json={
        "session_id": sid, "product_slug": slug, "color": "#111111",
        "size": size, "quantity": 1, "design_side": "front"
    })
    assert r.status_code == 200, r.text
    return r.json()


def _contact():
    return {"full_name": "TEST Buyer", "email": "test@example.com",
            "address": "1 St", "city": "Berlin", "country": "DE"}


def test_checkout_empty_cart_400():
    sid = f"TEST_{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{API}/checkout", json={"session_id": sid, "contact": _contact()})
    assert r.status_code == 400


def test_checkout_creates_order_and_clears_cart():
    sid = f"TEST_{uuid.uuid4().hex[:10]}"
    _add_cart(sid, "pants")
    _add_cart(sid, "longsleeve")
    r = requests.post(f"{API}/checkout", json={"session_id": sid, "contact": _contact()})
    assert r.status_code == 200, r.text
    o = r.json()
    assert o["id"] and o["session_id"] == sid
    assert o["status"] == "new"
    assert o["created_at"]
    assert len(o["items"]) == 2
    assert o["total"] == 49.0 + 69.0
    assert o["contact"]["email"] == "test@example.com"
    # cart cleared
    r = requests.get(f"{API}/cart", params={"session_id": sid})
    assert r.json() == []


def test_admin_login_ok_and_bad():
    r = requests.post(f"{API}/admin/login", json={"token": ADMIN_TOKEN})
    assert r.status_code == 200 and r.json()["ok"] is True
    r = requests.post(f"{API}/admin/login", json={"token": "wrong"})
    assert r.status_code == 401


def test_admin_orders_requires_token():
    r = requests.get(f"{API}/admin/orders")
    assert r.status_code == 401
    r = requests.get(f"{API}/admin/orders", headers={"X-Admin-Token": "nope"})
    assert r.status_code == 401
    r = requests.get(f"{API}/admin/orders", headers={"X-Admin-Token": ADMIN_TOKEN})
    assert r.status_code == 200
    orders = r.json()
    times = [o["created_at"] for o in orders]
    assert times == sorted(times, reverse=True)


def test_admin_update_status_flow():
    sid = f"TEST_{uuid.uuid4().hex[:10]}"
    _add_cart(sid, "tshirt")
    r = requests.post(f"{API}/checkout", json={"session_id": sid, "contact": _contact()})
    oid = r.json()["id"]
    # invalid status
    r = requests.patch(f"{API}/admin/orders/{oid}", params={"status": "bogus"},
                       headers={"X-Admin-Token": ADMIN_TOKEN})
    assert r.status_code == 400
    # non-existent
    r = requests.patch(f"{API}/admin/orders/does-not-exist", params={"status": "shipped"},
                       headers={"X-Admin-Token": ADMIN_TOKEN})
    assert r.status_code == 404
    # valid
    r = requests.patch(f"{API}/admin/orders/{oid}", params={"status": "shipped"},
                       headers={"X-Admin-Token": ADMIN_TOKEN})
    assert r.status_code == 200
    # verify persisted
    r = requests.get(f"{API}/admin/orders", headers={"X-Admin-Token": ADMIN_TOKEN})
    assert any(o["id"] == oid and o["status"] == "shipped" for o in r.json())


def test_admin_stats_shape():
    r = requests.get(f"{API}/admin/stats", headers={"X-Admin-Token": ADMIN_TOKEN})
    assert r.status_code == 200
    d = r.json()
    for k in ("total_orders", "total_designs", "total_uploads", "revenue"):
        assert k in d
    assert isinstance(d["total_orders"], int)
    assert isinstance(d["revenue"], (int, float))
