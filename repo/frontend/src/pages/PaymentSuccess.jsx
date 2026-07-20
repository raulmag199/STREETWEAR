import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Check } from "lucide-react";
import axios from "axios";
import { useT } from "@/i18n/LanguageContext";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [status, setStatus] = useState({ payment_status: "pending" });
  const [attempts, setAttempts] = useState(0);
  const timer = useRef(null);
  const { t } = useT();

  useEffect(() => {
    if (!sessionId) return;

    const poll = async () => {
      try {
        const { data } = await axios.get(`${API}/payments/status/${sessionId}`);
        setStatus(data);
        setAttempts((a) => a + 1);
        if (data.payment_status === "paid") {
          window.dispatchEvent(new Event("cart:update"));
        } else if (attempts < 8 && data.payment_status !== "failed" && data.payment_status !== "expired") {
          timer.current = setTimeout(poll, 2000);
        }
      } catch (_) {
        timer.current = setTimeout(poll, 3000);
      }
    };
    poll();
    return () => timer.current && clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const paid = status.payment_status === "paid";

  return (
    <div data-testid="payment-success-root" className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg border border-white/20 bg-obsidian p-8 md:p-12 text-center space-y-6">
        <div className={`mx-auto w-16 h-16 border-2 flex items-center justify-center ${paid ? "border-acid" : "border-white/30"}`}>
          {paid ? (
            <Check className="h-8 w-8 text-acid" strokeWidth={3} />
          ) : (
            <div className="h-3 w-3 bg-white/60 animate-flicker" />
          )}
        </div>
        <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid">
          {t("payment.pre")}
        </p>
        <h1 className="font-display uppercase text-4xl md:text-5xl leading-none tracking-tighter">
          {paid ? t("payment.success_title") : t("payment.confirming")}
        </h1>
        <p className="font-mono text-sm text-white/60 max-w-md mx-auto">
          {paid ? t("payment.success_desc") : t("payment.confirming_desc")}
        </p>
        {status.order_id && (
          <div className="font-mono text-[11px] uppercase tracking-widest text-white/50">
            {t("payment.order_id")} · #{String(status.order_id).slice(0, 8)}
          </div>
        )}
        {typeof status.amount === "number" && (
          <div className="font-display text-3xl">${status.amount.toFixed(2)}</div>
        )}
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
          <Link
            to="/studio"
            className="inline-flex items-center justify-center gap-2 bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors"
          >
            {t("payment.keep_designing")}
            <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
          </Link>
          <Link
            to="/closet"
            className="inline-flex items-center justify-center gap-2 border border-white/25 text-white font-mono text-[11px] uppercase tracking-widest px-6 py-3 hover:bg-white hover:text-black transition-colors"
          >
            {t("payment.open_closet")}
          </Link>
        </div>
      </div>
    </div>
  );
}
