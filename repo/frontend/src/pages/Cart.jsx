import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Trash2, ArrowUpRight, X } from "lucide-react";
import { listCart, removeCartItem, clearCart, placeOrder } from "@/lib/api";
import { CART } from "@/constants/testIds";
import { useT } from "@/i18n/LanguageContext";

export default function Cart() {
  const { t } = useT();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    address: "",
    city: "",
    country: "",
  });

  const load = async () => {
    try {
      setLoading(true);
      const data = await listCart();
      setItems(data);
    } catch (e) {
      toast.error("Could not load cart");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const remove = async (id) => {
    await removeCartItem(id);
    toast.success(t("cart.removed"));
    window.dispatchEvent(new Event("cart:update"));
    load();
  };

  const wipe = async () => {
    if (items.length === 0) return;
    await clearCart();
    toast.success(t("cart.cleared"));
    window.dispatchEvent(new Event("cart:update"));
    load();
  };

  const submitOrder = async (e) => {
    e.preventDefault();
    try {
      setPlacing(true);
      const order = await placeOrder(form);
      toast.success(`${t("cart.order_placed")} · ${t("cart.order_id")} #${order.id.slice(0, 8)}`, {
        description: t("cart.order_success_msg"),
      });
      setCheckoutOpen(false);
      setForm({ full_name: "", email: "", address: "", city: "", country: "" });
      window.dispatchEvent(new Event("cart:update"));
      load();
    } catch (err) {
      toast.error(t("cart.order_failed"));
    } finally {
      setPlacing(false);
    }
  };

  const subtotal = items.reduce(
    (sum, it) => sum + (it.unit_price || 0) * (it.quantity || 1),
    0,
  );

  return (
    <div data-testid={CART.root} className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1600px] px-4 md:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
              {t("cart.pre")}
            </p>
            <h1 className="font-display uppercase text-5xl md:text-7xl leading-none tracking-tighter">
              {t("cart.title")}
            </h1>
          </div>
          {items.length > 0 && (
            <button
              onClick={wipe}
              data-testid={CART.clear}
              className="self-start md:self-auto border border-white/30 px-5 py-3 text-xs font-mono tracking-[0.25em] uppercase text-white/80 hover:bg-white hover:text-black transition-colors"
            >
              {t("cart.clear")}
            </button>
          )}
        </div>

        {loading ? (
          <div className="font-mono text-white/50 text-sm">Loading…</div>
        ) : items.length === 0 ? (
          <div
            data-testid={CART.empty}
            className="border border-white/15 p-12 text-center"
          >
            <div className="font-display text-4xl md:text-5xl uppercase text-white/40">
              {t("cart.empty_title")}
            </div>
            <p className="mt-4 font-mono text-sm text-white/50">
              {t("cart.empty_desc")}
            </p>
            <Link
              to="/studio"
              className="mt-8 inline-flex items-center gap-3 bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors"
            >
              {t("cart.enter_studio")} <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 border border-white/15 divide-y divide-white/10">
              {items.map((it) => (
                <div
                  key={it.id}
                  data-testid={CART.item(it.id)}
                  className="p-4 md:p-6 flex gap-4 md:gap-6 items-start"
                >
                  <div
                    className="w-24 h-28 md:w-32 md:h-36 shrink-0 border border-white/15 checker-bg flex items-center justify-center overflow-hidden"
                    style={{ background: it.color }}
                  >
                    {it.preview_data ? (
                      <img
                        src={it.preview_data}
                        alt=""
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-widest text-black/60">
                        {it.product_slug}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-display uppercase text-xl md:text-2xl leading-none">
                      {it.product_name}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-widest text-white/60">
                      <span className="border border-white/20 px-2 py-1">
                        {t("cart.size")} · {it.size}
                      </span>
                      <span className="border border-white/20 px-2 py-1 flex items-center gap-2">
                        <span
                          className="w-3 h-3 border border-white/30"
                          style={{ background: it.color }}
                        />
                        {it.color}
                      </span>
                      <span className="border border-white/20 px-2 py-1">
                        {t("cart.qty")} · {it.quantity}
                      </span>
                      {it.design_filename && (
                        <span className="border border-acid/50 text-acid px-2 py-1 truncate max-w-[180px]">
                          {it.design_filename}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end gap-3">
                    <div className="font-display text-2xl">
                      ${(it.unit_price * (it.quantity || 1)).toFixed(2)}
                    </div>
                    <button
                      onClick={() => remove(it.id)}
                      data-testid={CART.removeItem(it.id)}
                      aria-label="Remove item"
                      className="p-2 border border-white/25 text-white/80 hover:bg-destructive hover:border-destructive hover:text-white transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-white/15 p-6 h-fit lg:sticky lg:top-24">
              <div className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid">
                {t("cart.summary")}
              </div>
              <div className="mt-6 flex justify-between font-mono text-sm text-white/80">
                <span>{t("cart.subtotal")}</span>
                <span data-testid={CART.total}>${subtotal.toFixed(2)}</span>
              </div>
              <div className="mt-2 flex justify-between font-mono text-sm text-white/50">
                <span>{t("cart.shipping")}</span>
                <span>{t("cart.shipping_note")}</span>
              </div>
              <div className="mt-6 h-px bg-white/10" />
              <div className="mt-6 flex justify-between font-display text-3xl">
                <span>{t("cart.total")}</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <button
                data-testid={CART.checkout}
                onClick={() => setCheckoutOpen(true)}
                className="mt-8 w-full inline-flex items-center justify-center gap-3 bg-acid text-black font-heavy uppercase tracking-widest px-6 py-4 text-sm hover:bg-acid-dim transition-colors"
              >
                {t("cart.checkout")}
                <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
              </button>
              <p className="mt-4 font-mono text-[10px] text-white/40 leading-relaxed uppercase tracking-widest">
                {t("cart.session_hint")}
              </p>
            </div>
          </div>
        )}
      </div>

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={submitOrder}
            data-testid={CART.checkoutForm}
            className="w-full max-w-md bg-obsidian border border-white/20 p-6 md:p-8 my-8 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-1">
                  {t("cart.pre")}
                </p>
                <h2 className="font-display uppercase text-3xl md:text-4xl leading-none tracking-tight">
                  {t("cart.checkout_title")}
                </h2>
                <p className="mt-2 font-mono text-xs text-white/60">
                  {t("cart.checkout_desc")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                data-testid={CART.closeCheckout}
                aria-label="Close"
                className="p-1.5 border border-white/20 text-white/70 hover:bg-white/5 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                  {t("cart.full_name")}
                </span>
                <input
                  required
                  data-testid={CART.fieldName}
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                  {t("cart.email")}
                </span>
                <input
                  required
                  type="email"
                  data-testid={CART.fieldEmail}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                  {t("cart.address")}
                </span>
                <input
                  required
                  data-testid={CART.fieldAddress}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                    {t("cart.city")}
                  </span>
                  <input
                    required
                    data-testid={CART.fieldCity}
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                    {t("cart.country")}
                  </span>
                  <input
                    required
                    data-testid={CART.fieldCountry}
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-between items-baseline pt-2 border-t border-white/10">
              <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-white/50">
                {t("cart.total")}
              </span>
              <span className="font-display text-3xl">${subtotal.toFixed(2)}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="border border-white/25 text-white font-mono text-[11px] uppercase tracking-widest px-4 py-3 hover:bg-white/5 transition-colors"
              >
                {t("cart.cancel")}
              </button>
              <button
                type="submit"
                disabled={placing}
                data-testid={CART.placeOrder}
                className="bg-acid text-black font-heavy uppercase tracking-widest px-4 py-3 text-xs hover:bg-acid-dim transition-colors disabled:opacity-60 disabled:pointer-events-none"
              >
                {placing ? t("cart.placing") : t("cart.place_order")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
