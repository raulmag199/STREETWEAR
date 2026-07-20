// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/auth/AuthContext";
import { useT } from "@/i18n/LanguageContext";
import { LOGIN } from "@/constants/testIds";

export default function Login() {
  const { user, loading, login } = useAuth();
  const { t } = useT();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center font-mono text-white/50 text-sm">
        …
      </div>
    );
  }

  if (user) return <Navigate to="/studio" replace />;

  const handleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/auth/callback";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await login({ email: email.trim(), password });
      navigate("/studio", { replace: true });
      window.dispatchEvent(new Event("cart:update"));
    } catch (err) {
      toast.error(t("auth.login_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md border border-white/20 bg-obsidian p-6 md:p-10 space-y-8">
        <div>
          <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
            {t("auth.pre")}
          </p>
          <h1 className="font-display uppercase text-4xl md:text-5xl leading-none tracking-tighter">
            {t("auth.title")}
          </h1>
          <p className="mt-3 font-mono text-xs text-white/60 leading-relaxed">
            {t("auth.desc")}
          </p>
        </div>

        <button
          onClick={handleLogin}
          data-testid="auth-google-login"
          className="w-full inline-flex items-center justify-center gap-3 bg-white text-black font-heavy uppercase tracking-widest px-6 py-4 text-sm hover:bg-acid transition-colors"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
          {t("auth.sign_in_google")}
          <ArrowUpRight className="h-4 w-4" strokeWidth={3} />
        </button>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-white/40">
            {t("auth.or")}
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handlePasswordLogin} className="space-y-4">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
              {t("auth.email")}
            </span>
            <input
              required
              type="email"
              data-testid={LOGIN.emailInput}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
              placeholder="tu@email.com"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
              {t("auth.password")}
            </span>
            <input
              required
              type="password"
              data-testid={LOGIN.passwordInput}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
              placeholder="••••••••"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            data-testid={LOGIN.submitButton}
            className="w-full bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors disabled:opacity-60 disabled:pointer-events-none"
          >
            {submitting ? "…" : t("auth.sign_in")}
          </button>
        </form>

        <Link
          to="/register"
          data-testid={LOGIN.registerLink}
          className="block text-center font-mono text-xs text-white/60 hover:text-acid"
        >
          {t("auth.no_account")}
        </Link>

        <div className="border-t border-white/10 pt-6 space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-widest text-white/40">
            {t("auth.what_you_get")}
          </div>
          <ul className="font-mono text-xs text-white/70 space-y-1 list-disc pl-4">
            <li>{t("auth.perk_closet")}</li>
            <li>{t("auth.perk_cart")}</li>
            <li>{t("auth.perk_orders")}</li>
          </ul>
        </div>

        <Link
          to="/studio"
          className="block text-center font-mono text-[10px] tracking-widest uppercase text-white/40 hover:text-white"
        >
          {t("auth.skip")}
        </Link>
      </div>
    </div>
  );
}
