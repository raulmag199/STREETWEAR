# VOID/LAB — Streetwear Custom Studio · PRD

## Original problem statement
Rebuild of the Custom Studio (garment editor) with CSS/overlap bug fix and full responsive design (mobile / tablet / desktop). Stack: React + FastAPI + MongoDB. Priority feature: garment editor with color picker, image upload, drag/resize on live preview, size selector, add-to-cart. No Stripe in this drop.

## User personas
- **Independent artist / illustrator** — uploads own artwork and orders single-run pieces.
- **Streetwear brand founder** — prototypes drops and mock-ups without external design tools.
- **Casual buyer** — customizes a tee for a personal statement / gift.

## Core requirements (static)
- Live canvas editor (Fabric.js v6) supporting T-shirt and Hoodie silhouettes, front & back panels.
- Color palette applied to garment fill; user artwork uploaded to Emergent Object Storage; drag/scale/rotate inside a printable-area guide.
- Size selector (S / M / L / XL / XXL), add-to-cart persistence in MongoDB (session-bound).
- Mobile / tablet / desktop responsive layout (no overlaps, fluid typography).
- Brutalist streetwear aesthetic: Anton display + IBM Plex Mono, acid green (#CCFF00) accent on obsidian black.

## Architecture / tasks done
- **Backend (`/app/backend/server.py`)**
  - Product catalog (2 seed products: `tshirt`, `hoodie`).
  - Emergent Object Storage init on startup (`storage_key`) with 403 refresh retry.
  - Endpoints: `GET /api/products`, `GET /api/products/{slug}`, `POST /api/uploads/design`, `GET /api/uploads/file/{path}`, `POST/GET/DELETE /api/cart`, `DELETE /api/cart/{item_id}`.
  - Session isolation via `session_id` query param (no auth in v1).
- **Frontend**
  - Routes: `/`, `/studio`, `/studio/:slug`, `/cart`.
  - `Home.jsx` — hero, marquee, process grid, manifest CTA.
  - `Studio.jsx` — product+view toolbar, `ProductCanvas` (Fabric.js), Color / Design / Fit tabs, order summary + add-to-cart.
  - `ProductCanvas.jsx` — Fabric v6 canvas with SVG garment paths, printable-area guide, imperative `centerDesign / deleteDesign / clearAll / exportPng`.
  - `Cart.jsx` — session-bound cart list with subtotal + clear.
  - `Navbar.jsx` — sticky nav with live cart count (event `cart:update`).
  - `lib/api.js` — axios client + `getSessionId()` from localStorage.
- **Design system**: `tailwind.config.js` extended with `acid / void / obsidian / surface`, `Anton / IBM Plex Mono / Archivo Black` font families. Global CSS with grain overlay, brutalist selection, checkered canvas frame.

## What's been implemented (2026-02)
- MVP complete: Home + Custom Studio (tee + hoodie, front/back, 12 colorways, 5 sizes, live Fabric editor, upload → storage → preview → add to cart) + Cart page with subtotal, clear, remove.
- Emergent Object Storage integrated (verified `storage=true` at boot).
- Testing agent: **backend 100 %**, **frontend 100 %** (iteration_1.json).
- Full responsive: mobile 375 px, tablet 768 px, desktop 1440 px validated. No overlaps.

### 2026-02 · P2 batch shipped (Iteration 3)
- **i18n EN/ES**: full bilingual UI via `LanguageProvider` (`useT()` hook), persisted in `localStorage`. Toggle in navbar (desktop + mobile hamburger). All page copy translated: nav, hero, studio (tabs, panels, buttons, toasts), cart, closet, share, admin.
- **Admin panel `/admin`**: token-gated (`ADMIN_TOKEN` in `.env`, default `voidlab-admin-2026`). Stats cards (orders/revenue/designs/uploads), expandable order rows with shipping details + full item breakdown + design previews + design file link, live status dropdown (new / in_production / shipped / cancelled) via `PATCH /api/admin/orders/{id}`.
- **Real checkout**: `POST /api/checkout` creates an `Order` snapshot from cart items and clears the cart. Cart page opens an inline modal with contact form (name/email/address/city/country). Toast confirms order id.
- **Cleaner garment silhouettes + new products**: Redrawn tshirt/hoodie as technical-flat SVG paths; added `longsleeve` ($49) and `pants` ($69). Studio product selector now shows 4 buttons. Print areas repositioned to match new geometry.
- Backend: 24/24 pytest pass. Frontend E2E 100 % desktop + mobile (iteration_3.json).
- **In-studio text tool**: new "Text" tab, `fabric.IText` layers with 8 typefaces (Anton, Archivo Black, Bebas Neue, Monoton, Rubik Mono One, VT323, IBM Plex Mono, Space Grotesk), 6 fill colors, size slider (16–140), inline canvas editing, per-layer delete.
- **Closet (`/closet`)**: session-bound saved designs, grid cards with preview, Load → hydrates `/studio?load=<id>` with color/size/product/view/design/transform/texts, Share, Delete.
- **Share URL (`/d/:shareId`)**: `POST /api/designs/{id}/share` returns 10-char hex share id; public viewer with "Remix in Studio" CTA that routes to `/studio?share=<id>`. Idempotent share id reuse.
- Backend: 6 new endpoints validated by pytest (17/17). Route ordering: `/designs/share/{share_id}` before `/designs/{design_id}`.
- Frontend: testing agent iteration_2 = **backend 100 %, frontend 100 %**.

## Prioritized backlog
### P0 (next drop)
- Stripe checkout (or Razorpay) → replace the contact-only checkout with real payments.
- Auth (Emergent Google or JWT) so closets/orders persist across devices.
### P1 ✅ shipped
### P2 ✅ shipped (iteration 3)
- ~~In-studio text tool with custom fonts~~
- ~~User closet + share URL~~
- ~~Bilingual UI EN/ES~~
- ~~Admin panel for orders~~
- ~~Cleaner garment silhouettes + longsleeve + pants~~
### P3
- Community feed of publicly shared designs at `/community`.
- "1-click share to unlock -10 %" viral loop.
- Product zoom / hi-res render on hover.
- Print-ready export (300 DPI) for internal fulfilment.
- Additional garments: caps, tote, shorts.
- Order tracking page for buyers (via order id + email lookup).

