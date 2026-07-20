import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useT } from "@/i18n/LanguageContext";

export default function PaymentCancel() {
  const { t } = useT();
  return (
    <div data-testid="payment-cancel-root" className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md border border-white/20 bg-obsidian p-8 md:p-10 text-center space-y-5">
        <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-destructive">
          {t("payment.cancel_pre")}
        </p>
        <h1 className="font-display uppercase text-4xl leading-none tracking-tighter">
          {t("payment.cancel_title")}
        </h1>
        <p className="font-mono text-sm text-white/60">
          {t("payment.cancel_desc")}
        </p>
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 bg-white text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid transition-colors"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={3} />
          {t("payment.back_to_cart")}
        </Link>
      </div>
    </div>
  );
}
