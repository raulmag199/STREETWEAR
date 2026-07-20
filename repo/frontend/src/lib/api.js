import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

// Session id (anonymous cart)
const SESSION_KEY = "voidlab_session_id";
export function getSessionId() {
  let sid = localStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `s_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    localStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

// ----- Affiliate referral capture -----
const REF_KEY = "voidlab_ref_code";

// Call once on app boot. If the URL carries ?ref=CODE, remember it (last
// click wins) so it can be attached to any later cart/checkout activity.
export function captureReferral() {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) {
      localStorage.setItem(REF_KEY, ref.trim().toUpperCase());
    }
  } catch (_) { /* noop */ }
}

export function getReferralCode() {
  return localStorage.getItem(REF_KEY) || null;
}

export function fileUrl(path) {
  if (!path) return null;
  return `${API}/uploads/file/${path}`;
}

export async function uploadDesign(file) {
  const sid = getSessionId();
  const fd = new FormData();
  fd.append("file", file);
  const { data } = await api.post(`/uploads/design?session_id=${sid}`, fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function addToCart(payload) {
  const sid = getSessionId();
  const { data } = await api.post("/cart", {
    session_id: sid,
    referral_code: getReferralCode(),
    ...payload,
  });
  return data;
}

export async function listCart() {
  const sid = getSessionId();
  const { data } = await api.get(`/cart?session_id=${sid}`);
  return data;
}

export async function removeCartItem(id) {
  const sid = getSessionId();
  const { data } = await api.delete(`/cart/${id}?session_id=${sid}`);
  return data;
}

export async function clearCart() {
  const sid = getSessionId();
  const { data } = await api.delete(`/cart?session_id=${sid}`);
  return data;
}

export async function fetchProducts() {
  const { data } = await api.get("/products");
  return data;
}

// ----- Saved designs (closet) -----
export async function saveDesign(payload) {
  const sid = getSessionId();
  const { data } = await api.post("/designs", { session_id: sid, ...payload });
  return data;
}

export async function listDesigns() {
  const sid = getSessionId();
  const { data } = await api.get(`/designs?session_id=${sid}`);
  return data;
}

export async function fetchDesign(id) {
  const sid = getSessionId();
  const { data } = await api.get(`/designs/${id}?session_id=${sid}`);
  return data;
}

export async function deleteDesign(id) {
  const sid = getSessionId();
  const { data } = await api.delete(`/designs/${id}?session_id=${sid}`);
  return data;
}

export async function shareDesign(id) {
  const sid = getSessionId();
  const { data } = await api.post(`/designs/${id}/share?session_id=${sid}`);
  return data;
}

export async function fetchPublicDesign(shareId) {
  const { data } = await api.get(`/designs/share/${shareId}`);
  return data;
}

export async function setDesignLicense(id, licensedForResale) {
  const sid = getSessionId();
  const { data } = await api.patch(`/designs/${id}/license`, {
    session_id: sid,
    licensed_for_resale: licensedForResale,
  });
  return data;
}

// ----- Affiliate program & Stripe Connect payouts -----
export async function fetchAffiliateMe() {
  const { data } = await api.get("/affiliate/me");
  return data;
}

export async function fetchAffiliateEarnings() {
  const { data } = await api.get("/affiliate/earnings");
  return data;
}

export async function connectOnboard() {
  const returnUrl = `${window.location.origin}/affiliate?connect=return`;
  const refreshUrl = `${window.location.origin}/affiliate?connect=refresh`;
  const { data } = await api.post("/affiliate/connect/onboard", {
    return_url: returnUrl,
    refresh_url: refreshUrl,
  });
  return data;
}

export async function connectRefresh() {
  const { data } = await api.get("/affiliate/connect/refresh");
  return data;
}

export async function adminListCommissions() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/commissions", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

// ----- Checkout -----
export async function placeOrder(contact) {
  const sid = getSessionId();
  const { data } = await api.post("/checkout", { session_id: sid, contact });
  return data;
}

export async function createStripeCheckout(contact) {
  const sid = getSessionId();
  const origin_url = window.location.origin;
  const { data } = await api.post("/payments/checkout", {
    session_id: sid,
    origin_url,
    contact,
  });
  return data;
}

// ----- Cookie consent -----
export async function getConsent(sessionId) {
  const { data } = await api.get("/consent", { params: { session_id: sessionId } });
  return data;
}

export async function setConsent(sessionId, { analytics, advertising, do_not_sell }) {
  const { data } = await api.put("/consent", {
    session_id: sessionId,
    analytics,
    advertising,
    do_not_sell,
  });
  return data;
}

// ----- Reviews -----
export async function fetchReviews(productSlug) {
  const { data } = await api.get("/reviews", { params: { product_slug: productSlug } });
  return data;
}

export async function fetchReviewsSummary(productSlug) {
  const { data } = await api.get("/reviews/summary", { params: { product_slug: productSlug } });
  return data;
}

export async function submitReview({ product_slug, rating, comment }) {
  const { data } = await api.post("/reviews", { product_slug, rating, comment });
  return data;
}

export async function deleteReview(id) {
  const token = getAdminToken();
  const { data } = await api.delete(`/reviews/${id}`, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

// ----- Email/password auth -----
export async function registerUser({ email, password, name }) {
  const { data } = await api.post("/auth/register", { email, password, name });
  return data;
}

export async function loginUser({ email, password }) {
  const { data } = await api.post("/auth/login", { email, password });
  return data;
}

// ----- Admin -----
const ADMIN_KEY = "voidlab_admin_token";

export function getAdminToken() {
  return localStorage.getItem(ADMIN_KEY);
}

export function setAdminToken(t) {
  if (t) localStorage.setItem(ADMIN_KEY, t);
  else localStorage.removeItem(ADMIN_KEY);
}

export async function adminLogin(token) {
  const { data } = await api.post("/admin/login", { token });
  setAdminToken(token);
  return data;
}

export async function adminListOrders() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/orders", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminUpdateOrderStatus(id, status) {
  const token = getAdminToken();
  const { data } = await api.patch(
    `/admin/orders/${id}?status=${encodeURIComponent(status)}`,
    {},
    { headers: token ? { "X-Admin-Token": token } : {} },
  );
  return data;
}

export async function adminEditOrder(id, payload) {
  const token = getAdminToken();
  const { data } = await api.put(`/admin/orders/${id}`, payload, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminDeleteOrder(id) {
  const token = getAdminToken();
  const { data } = await api.delete(`/admin/orders/${id}`, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminStats() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/stats", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

// ----- Admin: users -----
export async function adminListUsers() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/users", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminSetUserAdmin(userId, isAdmin) {
  const token = getAdminToken();
  const { data } = await api.patch(
    `/admin/users/${userId}`,
    { is_admin: isAdmin },
    { headers: token ? { "X-Admin-Token": token } : {} },
  );
  return data;
}

export async function adminDeleteUser(userId) {
  const token = getAdminToken();
  const { data } = await api.delete(`/admin/users/${userId}`, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

// ----- Admin: products -----
export async function adminListProducts() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/products", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminCreateProduct(payload) {
  const token = getAdminToken();
  const { data } = await api.post("/admin/products", payload, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminUpdateProduct(id, payload) {
  const token = getAdminToken();
  const { data } = await api.put(`/admin/products/${id}`, payload, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminDeleteProduct(id) {
  const token = getAdminToken();
  const { data } = await api.delete(`/admin/products/${id}`, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

// ----- Admin: designs -----
export async function adminListUploadedDesigns() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/designs", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminDeleteUploadedDesign(id) {
  const token = getAdminToken();
  const { data } = await api.delete(`/admin/designs/${id}`, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminListSavedDesigns() {
  const token = getAdminToken();
  const { data } = await api.get("/admin/saved-designs", {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}

export async function adminDeleteSavedDesign(id) {
  const token = getAdminToken();
  const { data } = await api.delete(`/admin/saved-designs/${id}`, {
    headers: token ? { "X-Admin-Token": token } : {},
  });
  return data;
}
