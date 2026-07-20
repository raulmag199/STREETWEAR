import { useEffect, useState, useCallback } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Copy, ArrowUpRight, CheckCircle2, ExternalLink } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import {
  fetchAffiliateMe,
  fetchAffiliateEarnings,
  connectOnboard,
  connectRefresh,
} from "@/lib/api";

export default function Affiliate() {
  const { user, loading: authLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const [info, setInfo] = useState(null);
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [me, list] = await Promise.all([fetchAffiliateMe(), fetchAffiliateEarnings()]);
      setInfo(me);
      setEarnings(list);
    } catch (e) {
      toast.error("No se pudo cargar tu panel de afiliado");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    // If we're returning from Stripe onboarding, sync status first.
    const connectFlag = searchParams.get("connect");
    if (connectFlag) {
      connectRefresh()
        .then(() => load())
        .catch(() => load());
    } else {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, searchParams, load]);

  if (authLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center font-mono text-white/50 text-sm">
        …
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const copyLink = async () => {
    if (!info?.referral_link) return;
    try {
      await navigator.clipboard.writeText(info.referral_link);
      toast.success("Enlace copiado");
    } catch (_) {
      toast.success(`Tu enlace: ${info.referral_link}`);
    }
  };

  const handleConnect = async () => {
    try {
      setConnecting(true);
      const { onboarding_url } = await connectOnboard();
      window.location.href = onboarding_url;
    } catch (e) {
      toast.error("No se pudo iniciar la conexión con Stripe");
      setConnecting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1200px] px-4 md:px-8 py-12">
        <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
          Programa de afiliados
        </p>
        <h1 className="font-display uppercase text-5xl md:text-7xl leading-none tracking-tighter mb-10">
          Tus ganancias
        </h1>

        {loading ? (
          <div className="font-mono text-white/50 text-sm">Cargando…</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Referral link */}
            <div className="lg:col-span-2 border border-white/15 p-6 space-y-4">
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                Tu código de afiliado
              </div>
              <div className="font-display text-3xl tracking-widest text-acid">
                {info?.affiliate_code}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  readOnly
                  value={info?.referral_link || ""}
                  className="flex-1 bg-transparent border border-white/20 px-3 py-2 font-mono text-xs text-white/80"
                />
                <button
                  onClick={copyLink}
                  className="inline-flex items-center justify-center gap-2 bg-acid text-black font-heavy uppercase tracking-widest px-5 py-2 text-xs hover:bg-acid-dim transition-colors"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={3} /> Copiar
                </button>
              </div>
              <p className="font-mono text-xs text-white/50 leading-relaxed">
                Comparte este enlace. Si diseñas prendas y autorizas su reventa en tu
                <Link to="/closet" className="text-acid mx-1 hover:underline">
                  armario
                </Link>
                , ganarás el <strong className="text-white">21%</strong> en ventas
                orgánicas de tus diseños, y el <strong className="text-white">38%</strong>{" "}
                cuando la venta llegue a través de tu propio enlace de afiliado.
              </p>
            </div>

            {/* Stripe Connect */}
            <div className="border border-white/15 p-6 space-y-4 flex flex-col">
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                Cobros
              </div>
              {info?.stripe_connect_onboarded ? (
                <div className="flex items-center gap-2 text-acid font-mono text-sm">
                  <CheckCircle2 className="h-4 w-4" /> Cuenta conectada
                </div>
              ) : (
                <p className="font-mono text-xs text-white/50 leading-relaxed">
                  Conecta tu cuenta de Stripe para recibir tus comisiones automáticamente
                  en cada venta.
                </p>
              )}
              <button
                onClick={handleConnect}
                disabled={connecting}
                className="mt-auto inline-flex items-center justify-center gap-2 border border-acid text-acid font-heavy uppercase tracking-widest px-5 py-3 text-xs hover:bg-acid hover:text-black transition-colors disabled:opacity-50"
              >
                {info?.stripe_connect_onboarded ? "Actualizar datos de pago" : "Conectar con Stripe"}
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={3} />
              </button>
            </div>

            {/* Earnings summary */}
            <div className="border border-white/15 p-6">
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                Pendiente de pago
              </div>
              <div className="font-display text-4xl mt-2">
                ${(info?.pending_earnings ?? 0).toFixed(2)}
              </div>
            </div>
            <div className="border border-white/15 p-6">
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                Pagado
              </div>
              <div className="font-display text-4xl mt-2 text-acid">
                ${(info?.paid_earnings ?? 0).toFixed(2)}
              </div>
            </div>

            {/* Earnings list */}
            <div className="lg:col-span-3 border border-white/15">
              <div className="p-4 font-mono text-[10px] uppercase tracking-widest text-white/50 border-b border-white/10">
                Historial de comisiones
              </div>
              {earnings.length === 0 ? (
                <div className="p-6 font-mono text-sm text-white/40">
                  Aún no tienes comisiones. Autoriza la reventa de un diseño desde tu
                  armario y comparte tu enlace para empezar a ganar.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {earnings.map((e) => (
                    <div
                      key={e.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-2 font-mono text-xs"
                    >
                      <div className="text-white/70">
                        {e.product_slug} · venta ${e.sale_amount?.toFixed(2)} ·{" "}
                        {e.attribution === "affiliate" ? "vía tu enlace (38%)" : "orgánica (21%)"}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-acid">${e.commission_amount?.toFixed(2)}</span>
                        <span
                          className={`px-2 py-0.5 uppercase tracking-widest text-[10px] border ${
                            e.status === "paid"
                              ? "border-acid text-acid"
                              : "border-white/30 text-white/50"
                          }`}
                        >
                          {e.status === "paid" ? "Pagada" : "Pendiente"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <a
          href="https://dashboard.stripe.com/express"
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-white/40 hover:text-acid"
        >
          Panel de Stripe Express <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
