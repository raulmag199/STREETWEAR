import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  LogOut,
  Package,
  TrendingUp,
  Save,
  Upload,
  Trash2,
  Pencil,
  Shield,
  ShieldOff,
  Plus,
} from "lucide-react";
import {
  adminLogin,
  adminListOrders,
  adminStats,
  adminUpdateOrderStatus,
  adminEditOrder,
  adminDeleteOrder,
  adminListUsers,
  adminSetUserAdmin,
  adminDeleteUser,
  adminListProducts,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminListUploadedDesigns,
  adminDeleteUploadedDesign,
  adminListSavedDesigns,
  adminDeleteSavedDesign,
  getAdminToken,
  setAdminToken,
  fileUrl,
} from "@/lib/api";
import { ADMIN } from "@/constants/testIds";
import { useT } from "@/i18n/LanguageContext";
import { useAuth } from "@/auth/AuthContext";

const STATUS_OPTIONS = ["new", "in_production", "shipped", "cancelled"];
const TABS = ["orders", "products", "users", "designs"];

export default function Admin() {
  const { t } = useT();
  const { user } = useAuth();
  const [authed, setAuthed] = useState(!!getAdminToken() || !!user?.is_admin);
  const [tokenInput, setTokenInput] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [tab, setTab] = useState("orders");
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (user?.is_admin) setAuthed(true);
  }, [user]);

  const loadStats = async () => {
    try {
      setStats(await adminStats());
    } catch (e) {
      if (e?.response?.status === 401) {
        setAdminToken(null);
        setAuthed(false);
        toast.error(t("admin.wrong_token"));
      }
    }
  };

  useEffect(() => {
    if (authed) loadStats();
  }, [authed]);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      setLoggingIn(true);
      await adminLogin(tokenInput.trim());
      setAuthed(true);
      setTokenInput("");
    } catch (err) {
      toast.error(t("admin.wrong_token"));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setAuthed(false);
    setStats(null);
  };

  if (!authed) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <form
          onSubmit={handleLogin}
          data-testid={ADMIN.loginForm}
          className="w-full max-w-md border border-white/20 bg-obsidian p-6 md:p-8 space-y-6"
        >
          <div>
            <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
              {t("admin.pre")}
            </p>
            <h1 className="font-display uppercase text-4xl md:text-5xl leading-none tracking-tighter">
              {t("admin.login_title")}
            </h1>
            <p className="mt-3 font-mono text-xs text-white/60">
              {t("admin.login_desc")}
            </p>
          </div>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
              {t("admin.token")}
            </span>
            <input
              required
              type="password"
              autoFocus
              data-testid={ADMIN.tokenInput}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
              placeholder="voidlab-admin-..."
            />
          </label>
          <button
            type="submit"
            disabled={loggingIn}
            data-testid={ADMIN.loginBtn}
            className="w-full bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors disabled:opacity-60 disabled:pointer-events-none"
          >
            {loggingIn ? "…" : t("admin.login_btn")}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div data-testid={ADMIN.root} className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-8 md:py-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
              {t("admin.pre")}
            </p>
            <h1 className="font-display uppercase text-5xl md:text-7xl leading-none tracking-tighter">
              {t("admin.title")}
            </h1>
          </div>
          <button
            onClick={handleLogout}
            data-testid={ADMIN.logoutBtn}
            className="self-start md:self-auto inline-flex items-center gap-2 border border-white/25 px-4 py-2 font-mono text-[11px] uppercase tracking-widest text-white/80 hover:bg-white hover:text-black transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t("admin.logout")}
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
            {[
              { key: "orders", label: t("admin.total_orders"), val: stats.total_orders, icon: Package },
              { key: "revenue", label: t("admin.revenue"), val: `$${stats.revenue.toFixed(2)}`, icon: TrendingUp },
              { key: "designs", label: t("admin.designs_saved"), val: stats.total_designs, icon: Save },
              { key: "uploads", label: t("admin.uploads"), val: stats.total_uploads, icon: Upload },
            ].map((s) => (
              <div key={s.key} data-testid={ADMIN.statCard(s.key)} className="border border-white/15 p-4">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-white/50">
                  <s.icon className="h-3.5 w-3.5 text-acid" />
                  {s.label}
                </div>
                <div className="mt-3 font-display text-4xl">{s.val}</div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-white/10 pb-4">
          {TABS.map((tb) => (
            <button
              key={tb}
              onClick={() => setTab(tb)}
              data-testid={ADMIN.tab(tb)}
              className={`px-4 py-2 font-mono text-[11px] uppercase tracking-widest border transition-colors ${
                tab === tb
                  ? "bg-acid text-black border-acid"
                  : "border-white/20 text-white/70 hover:text-white"
              }`}
            >
              {t(`admin.tab_${tb}`)}
            </button>
          ))}
        </div>

        {tab === "orders" && <OrdersSection t={t} />}
        {tab === "products" && <ProductsSection t={t} />}
        {tab === "users" && <UsersSection t={t} currentUserId={user?.user_id} />}
        {tab === "designs" && <DesignsSection t={t} />}
      </div>
    </div>
  );
}

// ---------------- Orders ----------------
function OrdersSection({ t }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      setOrders(await adminListOrders());
    } catch (e) {
      toast.error("Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeStatus = async (id, status) => {
    try {
      await adminUpdateOrderStatus(id, status);
      toast.success(t("admin.order_updated"));
      load();
    } catch (e) {
      toast.error("Failed");
    }
  };

  const startEdit = (o) => {
    setEditingId(o.id);
    setEditForm({ ...o.contact });
  };

  const saveEdit = async (id) => {
    try {
      await adminEditOrder(id, { contact: editForm });
      toast.success(t("admin.order_updated"));
      setEditingId(null);
      load();
    } catch (e) {
      toast.error(t("admin.order_edit_failed"));
    }
  };

  const removeOrder = async (id) => {
    if (!window.confirm(t("admin.confirm_delete"))) return;
    try {
      await adminDeleteOrder(id);
      toast.success(t("admin.order_deleted"));
      load();
    } catch (e) {
      toast.error(t("admin.order_delete_failed"));
    }
  };

  return (
    <div>
      <h2 className="font-display uppercase text-3xl md:text-4xl mb-4">
        {t("admin.orders_title")}
      </h2>
      {loading ? (
        <div className="font-mono text-white/50 text-sm">Loading…</div>
      ) : orders.length === 0 ? (
        <div data-testid={ADMIN.empty} className="border border-white/15 p-12 text-center font-mono text-white/50">
          {t("admin.empty")}
        </div>
      ) : (
        <div data-testid={ADMIN.ordersTable} className="space-y-4">
          {orders.map((o) => (
            <details key={o.id} data-testid={ADMIN.orderRow(o.id)} className="group border border-white/15 bg-obsidian">
              <summary className="list-none cursor-pointer p-4 md:p-5 flex flex-wrap items-center gap-4 hover:bg-white/5">
                <div className="flex-1 min-w-[180px]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-white/40">
                    #{o.id.slice(0, 8)} · {new Date(o.created_at).toLocaleString()}
                  </div>
                  <div className="font-display uppercase text-xl leading-tight">{o.contact.full_name}</div>
                  <div className="font-mono text-[11px] text-white/50">{o.contact.email}</div>
                </div>
                <div className="font-mono text-[11px] uppercase tracking-widest text-white/60">
                  {t("admin.items")} · {o.items.length}
                </div>
                <div className="font-display text-2xl">${o.total.toFixed(2)}</div>
                <select
                  value={o.status}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => changeStatus(o.id, e.target.value)}
                  data-testid={ADMIN.orderStatusSelect(o.id)}
                  className={`bg-black border font-mono text-[10px] uppercase tracking-widest px-3 py-2 focus:outline-none ${
                    o.status === "shipped"
                      ? "border-acid text-acid"
                      : o.status === "cancelled"
                      ? "border-destructive text-destructive"
                      : "border-white/25 text-white/90"
                  }`}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {t(`admin.status_${s}`)}
                    </option>
                  ))}
                </select>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    startEdit(o);
                  }}
                  data-testid={ADMIN.orderEditBtn(o.id)}
                  className="p-2 border border-white/20 text-white/70 hover:text-acid hover:border-acid"
                  title={t("admin.edit")}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeOrder(o.id);
                  }}
                  data-testid={ADMIN.orderDeleteBtn(o.id)}
                  className="p-2 border border-white/20 text-white/70 hover:text-destructive hover:border-destructive"
                  title={t("admin.delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </summary>

              <div className="border-t border-white/10 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Address / edit form */}
                <div className="lg:col-span-1">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-acid mb-2">
                    {t("cart.address")}
                  </div>
                  {editingId === o.id ? (
                    <div className="space-y-2">
                      {["full_name", "email", "address", "city", "country"].map((field) => (
                        <input
                          key={field}
                          value={editForm[field] || ""}
                          onChange={(e) => setEditForm({ ...editForm, [field]: e.target.value })}
                          placeholder={t(`admin.${field === "full_name" ? "full_name" : field === "email" ? "user_email" : field}`)}
                          className="w-full bg-black border border-white/20 text-white font-mono text-xs px-2 py-1.5 focus:border-acid focus:outline-none"
                        />
                      ))}
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => saveEdit(o.id)}
                          className="flex-1 bg-acid text-black font-mono text-[10px] uppercase tracking-widest px-3 py-2"
                        >
                          {t("admin.save")}
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="flex-1 border border-white/20 text-white/70 font-mono text-[10px] uppercase tracking-widest px-3 py-2"
                        >
                          {t("admin.cancel")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="font-mono text-xs text-white/80 leading-relaxed whitespace-pre-line">
                      {o.contact.full_name}
                      {"\n"}
                      {o.contact.address}
                      {"\n"}
                      {o.contact.city}, {o.contact.country}
                      {"\n"}
                      {o.contact.email}
                    </div>
                  )}
                </div>

                {/* Items */}
                <div className="lg:col-span-2 space-y-3">
                  {o.items.map((it, i) => (
                    <div key={i} className="border border-white/10 p-3 flex gap-4 items-start">
                      <div
                        className="w-20 h-24 shrink-0 border border-white/15 checker-bg overflow-hidden flex items-center justify-center"
                        style={{ background: it.color }}
                      >
                        {it.preview_data ? (
                          <img src={it.preview_data} alt="" className="w-full h-full object-contain" />
                        ) : (
                          <span className="font-mono text-[9px] text-black/70 uppercase">{it.product_slug}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="font-display uppercase text-lg">{it.product_name}</div>
                        <div className="flex flex-wrap gap-1.5 font-mono text-[9px] uppercase tracking-widest text-white/60">
                          <span className="border border-white/15 px-1.5 py-0.5">{t("cart.size")} {it.size}</span>
                          <span className="border border-white/15 px-1.5 py-0.5 flex items-center gap-1">
                            <span className="w-2.5 h-2.5 border border-white/30" style={{ background: it.color }} />
                            {it.color}
                          </span>
                          <span className="border border-white/15 px-1.5 py-0.5">{t("cart.qty")} {it.quantity}</span>
                          <span className="border border-white/15 px-1.5 py-0.5">{it.design_side}</span>
                        </div>
                        {it.design_path && (
                          <div className="pt-1 font-mono text-[10px] text-white/50 flex items-center gap-2">
                            <a href={fileUrl(it.design_path)} target="_blank" rel="noreferrer" className="underline text-acid truncate max-w-[220px]">
                              {it.design_filename || "design"}
                            </a>
                          </div>
                        )}
                      </div>
                      <div className="text-right font-mono text-sm">
                        <div className="text-white/80">${(it.unit_price * it.quantity).toFixed(2)}</div>
                        <div className="text-white/40 text-[10px]">{it.quantity} × ${it.unit_price.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Products ----------------
function ProductsSection({ t }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", slug: "", base_price: "", description: "", sides: "front,back" });

  const load = async () => {
    try {
      setLoading(true);
      setProducts(await adminListProducts());
    } catch (e) {
      toast.error("Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const startEdit = (p) => {
    setEditingId(p.id);
    setEditForm({ ...p, sides: p.sides.join(",") });
  };

  const saveEdit = async (id) => {
    try {
      await adminUpdateProduct(id, {
        name: editForm.name,
        slug: editForm.slug,
        base_price: parseFloat(editForm.base_price),
        description: editForm.description,
        sides: editForm.sides.split(",").map((s) => s.trim()).filter(Boolean),
      });
      toast.success(t("admin.product_updated"));
      setEditingId(null);
      load();
    } catch (e) {
      toast.error(t("admin.product_save_failed"));
    }
  };

  const removeProduct = async (id) => {
    if (!window.confirm(t("admin.confirm_delete"))) return;
    try {
      await adminDeleteProduct(id);
      toast.success(t("admin.product_deleted"));
      load();
    } catch (e) {
      toast.error(t("admin.product_save_failed"));
    }
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    try {
      await adminCreateProduct({
        name: createForm.name,
        slug: createForm.slug,
        base_price: parseFloat(createForm.base_price),
        description: createForm.description,
        sides: createForm.sides.split(",").map((s) => s.trim()).filter(Boolean),
      });
      toast.success(t("admin.product_created"));
      setCreating(false);
      setCreateForm({ name: "", slug: "", base_price: "", description: "", sides: "front,back" });
      load();
    } catch (e) {
      toast.error(t("admin.product_save_failed"));
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display uppercase text-3xl md:text-4xl">{t("admin.products_title")}</h2>
        <button
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-2 border border-acid text-acid px-4 py-2 font-mono text-[11px] uppercase tracking-widest hover:bg-acid hover:text-black transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          {t("admin.add_product")}
        </button>
      </div>

      {creating && (
        <form
          onSubmit={submitCreate}
          data-testid={ADMIN.productCreateForm}
          className="border border-white/15 p-4 mb-6 grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          <input required placeholder={t("admin.product_name")} value={createForm.name}
            onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
            className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
          <input required placeholder={t("admin.product_slug")} value={createForm.slug}
            onChange={(e) => setCreateForm({ ...createForm, slug: e.target.value })}
            className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
          <input required type="number" step="0.01" placeholder={t("admin.product_price")} value={createForm.base_price}
            onChange={(e) => setCreateForm({ ...createForm, base_price: e.target.value })}
            className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
          <input placeholder={t("admin.product_sides")} value={createForm.sides}
            onChange={(e) => setCreateForm({ ...createForm, sides: e.target.value })}
            className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
          <textarea placeholder={t("admin.product_description")} value={createForm.description}
            onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
            className="md:col-span-2 bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" rows={2} />
          <button type="submit" className="md:col-span-2 bg-acid text-black font-mono text-[11px] uppercase tracking-widest px-4 py-2">
            {t("admin.save")}
          </button>
        </form>
      )}

      {loading ? (
        <div className="font-mono text-white/50 text-sm">Loading…</div>
      ) : products.length === 0 ? (
        <div className="border border-white/15 p-12 text-center font-mono text-white/50">{t("admin.no_products")}</div>
      ) : (
        <div data-testid={ADMIN.productsTable} className="space-y-3">
          {products.map((p) => (
            <div key={p.id} data-testid={ADMIN.productRow(p.id)} className="border border-white/15 bg-obsidian p-4">
              {editingId === p.id ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
                  <input value={editForm.slug} onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })}
                    className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
                  <input type="number" step="0.01" value={editForm.base_price} onChange={(e) => setEditForm({ ...editForm, base_price: e.target.value })}
                    className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
                  <input value={editForm.sides} onChange={(e) => setEditForm({ ...editForm, sides: e.target.value })}
                    className="bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" />
                  <textarea value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="md:col-span-2 bg-black border border-white/20 text-white font-mono text-xs px-3 py-2 focus:border-acid focus:outline-none" rows={2} />
                  <div className="md:col-span-2 flex gap-2">
                    <button onClick={() => saveEdit(p.id)} className="flex-1 bg-acid text-black font-mono text-[10px] uppercase tracking-widest px-3 py-2">
                      {t("admin.save")}
                    </button>
                    <button onClick={() => setEditingId(null)} className="flex-1 border border-white/20 text-white/70 font-mono text-[10px] uppercase tracking-widest px-3 py-2">
                      {t("admin.cancel")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <div className="font-display uppercase text-xl">{p.name}</div>
                    <div className="font-mono text-[11px] text-white/50">/{p.slug} · {p.sides.join(", ")}</div>
                    <div className="font-mono text-[11px] text-white/40 mt-1">{p.description}</div>
                  </div>
                  <div className="font-display text-2xl">${p.base_price.toFixed(2)}</div>
                  <button onClick={() => startEdit(p)} className="p-2 border border-white/20 text-white/70 hover:text-acid hover:border-acid" title={t("admin.edit")}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => removeProduct(p.id)} data-testid={ADMIN.productDeleteBtn(p.id)} className="p-2 border border-white/20 text-white/70 hover:text-destructive hover:border-destructive" title={t("admin.delete")}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Users ----------------
function UsersSection({ t, currentUserId }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      setUsers(await adminListUsers());
    } catch (e) {
      toast.error("Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleAdmin = async (u) => {
    try {
      await adminSetUserAdmin(u.user_id, !u.is_admin);
      toast.success(t("admin.user_updated"));
      load();
    } catch (e) {
      toast.error("Failed");
    }
  };

  const removeUser = async (u) => {
    if (!window.confirm(t("admin.confirm_delete"))) return;
    try {
      await adminDeleteUser(u.user_id);
      toast.success(t("admin.user_deleted"));
      load();
    } catch (e) {
      toast.error("Failed");
    }
  };

  return (
    <div>
      <h2 className="font-display uppercase text-3xl md:text-4xl mb-4">{t("admin.users_title")}</h2>
      {loading ? (
        <div className="font-mono text-white/50 text-sm">Loading…</div>
      ) : users.length === 0 ? (
        <div className="border border-white/15 p-12 text-center font-mono text-white/50">{t("admin.no_users")}</div>
      ) : (
        <div data-testid={ADMIN.usersTable} className="space-y-3">
          {users.map((u) => (
            <div key={u.user_id} data-testid={ADMIN.userRow(u.user_id)} className="border border-white/15 bg-obsidian p-4 flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[220px]">
                <div className="font-display uppercase text-lg flex items-center gap-2">
                  {u.name || u.email}
                  {u.is_admin && <Shield className="h-4 w-4 text-acid" />}
                </div>
                <div className="font-mono text-[11px] text-white/50">{u.email}</div>
              </div>
              <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest">
                {t("admin.user_created")}: {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}
              </div>
              <div className="font-mono text-[10px] text-white/40 uppercase tracking-widest">
                {t("admin.user_last_login")}: {u.last_login ? new Date(u.last_login).toLocaleDateString() : "—"}
              </div>
              <button
                onClick={() => toggleAdmin(u)}
                disabled={u.user_id === currentUserId}
                data-testid={ADMIN.userAdminToggle(u.user_id)}
                className="inline-flex items-center gap-2 border border-white/20 px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-white/80 hover:border-acid hover:text-acid disabled:opacity-40 disabled:pointer-events-none"
              >
                {u.is_admin ? <ShieldOff className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
                {u.is_admin ? t("admin.user_revoke_admin") : t("admin.user_make_admin")}
              </button>
              <button
                onClick={() => removeUser(u)}
                disabled={u.user_id === currentUserId}
                data-testid={ADMIN.userDeleteBtn(u.user_id)}
                className="p-2 border border-white/20 text-white/70 hover:text-destructive hover:border-destructive disabled:opacity-40 disabled:pointer-events-none"
                title={t("admin.delete")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Designs (uploads + saved) ----------------
function DesignsSection({ t }) {
  const [uploads, setUploads] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const [u, s] = await Promise.all([adminListUploadedDesigns(), adminListSavedDesigns()]);
      setUploads(u);
      setSaved(s);
    } catch (e) {
      toast.error("Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const removeUpload = async (id) => {
    if (!window.confirm(t("admin.confirm_delete"))) return;
    try {
      await adminDeleteUploadedDesign(id);
      toast.success(t("admin.design_deleted"));
      load();
    } catch (e) {
      toast.error("Failed");
    }
  };

  const removeSaved = async (id) => {
    if (!window.confirm(t("admin.confirm_delete"))) return;
    try {
      await adminDeleteSavedDesign(id);
      toast.success(t("admin.design_deleted"));
      load();
    } catch (e) {
      toast.error("Failed");
    }
  };

  if (loading) return <div className="font-mono text-white/50 text-sm">Loading…</div>;

  return (
    <div className="space-y-12">
      <div>
        <h2 className="font-display uppercase text-3xl md:text-4xl mb-4">{t("admin.designs_title")}</h2>
        {uploads.length === 0 ? (
          <div className="border border-white/15 p-12 text-center font-mono text-white/50">{t("admin.no_uploads")}</div>
        ) : (
          <div data-testid={ADMIN.uploadsTable} className="space-y-2">
            {uploads.map((d) => (
              <div key={d.id} className="border border-white/15 bg-obsidian p-3 flex items-center gap-4">
                <div
                  className="w-14 h-14 shrink-0 border border-white/15 overflow-hidden flex items-center justify-center bg-black/40"
                >
                  <img src={fileUrl(d.storage_path)} alt="" className="w-full h-full object-contain" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-xs text-white truncate">{d.original_filename}</div>
                  <div className="font-mono text-[10px] text-white/40">
                    {t("admin.design_owner")}: {d.session_id.slice(0, 12)} · {(d.size / 1024).toFixed(0)}KB · {new Date(d.created_at).toLocaleDateString()}
                  </div>
                </div>
                <button
                  onClick={() => removeUpload(d.id)}
                  data-testid={ADMIN.uploadDeleteBtn(d.id)}
                  className="p-2 border border-white/20 text-white/70 hover:text-destructive hover:border-destructive"
                  title={t("admin.delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="font-display uppercase text-3xl md:text-4xl mb-4">{t("admin.saved_designs_title")}</h2>
        {saved.length === 0 ? (
          <div className="border border-white/15 p-12 text-center font-mono text-white/50">{t("admin.no_saved_designs")}</div>
        ) : (
          <div data-testid={ADMIN.savedDesignsTable} className="space-y-2">
            {saved.map((d) => (
              <div key={d.id} className="border border-white/15 bg-obsidian p-3 flex items-center gap-4">
                <div className="w-14 h-16 shrink-0 border border-white/15 overflow-hidden flex items-center justify-center" style={{ background: d.color }}>
                  {d.preview_data && <img src={d.preview_data} alt="" className="w-full h-full object-contain" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-xs text-white truncate">{d.title}</div>
                  <div className="font-mono text-[10px] text-white/40">
                    {t("admin.design_owner")}: {d.session_id.slice(0, 12)} · {d.product_name} · {new Date(d.created_at).toLocaleDateString()}
                  </div>
                </div>
                <button
                  onClick={() => removeSaved(d.id)}
                  data-testid={ADMIN.savedDesignDeleteBtn(d.id)}
                  className="p-2 border border-white/20 text-white/70 hover:text-destructive hover:border-destructive"
                  title={t("admin.delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
