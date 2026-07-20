import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/auth/AuthContext";
import { useT } from "@/i18n/LanguageContext";
import { REGISTER } from "@/constants/testIds";

export default function Register() {
  const { user, loading, register } = useAuth();
  const { t } = useT();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center font-mono text-white/50 text-sm">
        …
      </div>
    );
  }

  if (user) return <Navigate to="/studio" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error(t("auth.password_too_short"));
      return;
    }
    if (password !== passwordConfirm) {
      toast.error(t("auth.password_mismatch"));
      return;
    }
    try {
      setSubmitting(true);
      await register({ email: email.trim(), password, name: name.trim() });
      navigate("/studio", { replace: true });
      window.dispatchEvent(new Event("cart:update"));
    } catch (err) {
      if (err?.response?.status === 409) {
        toast.error(t("auth.email_taken"));
      } else {
        toast.error(t("auth.register_failed"));
      }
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
            {t("auth.register_title")}
          </h1>
          <p className="mt-3 font-mono text-xs text-white/60 leading-relaxed">
            {t("auth.register_desc")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
              {t("auth.name")}
            </span>
            <input
              required
              type="text"
              autoFocus
              data-testid={REGISTER.nameInput}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
              placeholder="Jane Doe"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
              {t("auth.email")}
            </span>
            <input
              required
              type="email"
              data-testid={REGISTER.emailInput}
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
              minLength={8}
              data-testid={REGISTER.passwordInput}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
              placeholder="••••••••"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/50">
              {t("auth.password_confirm")}
            </span>
            <input
              required
              type="password"
              minLength={8}
              data-testid={REGISTER.passwordConfirmInput}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="mt-1 w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none"
              placeholder="••••••••"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            data-testid={REGISTER.submitButton}
            className="w-full bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors disabled:opacity-60 disabled:pointer-events-none"
          >
            {submitting ? "…" : t("auth.register_submit")}
          </button>
        </form>

        <Link
          to="/login"
          data-testid={REGISTER.loginLink}
          className="block text-center font-mono text-xs text-white/60 hover:text-acid"
        >
          {t("auth.have_account")}
        </Link>
      </div>
    </div>
  );
}
