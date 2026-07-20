import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { useT } from "@/i18n/LanguageContext";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { exchangeSession } = useAuth();
  const { t } = useT();
  const processed = useRef(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    const hash = window.location.hash || "";
    const match = hash.match(/session_id=([^&]+)/);
    if (!match) {
      navigate("/login", { replace: true });
      return;
    }
    const sid = decodeURIComponent(match[1]);
    exchangeSession(sid)
      .then(() => {
        // Clear the fragment and land on studio
        window.history.replaceState(null, "", "/studio");
        navigate("/studio", { replace: true });
        window.dispatchEvent(new Event("cart:update"));
      })
      .catch(() => {
        setError(true);
      });
  }, [exchangeSession, navigate]);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
      <div className="font-mono text-sm text-white/60 flex flex-col items-center gap-2">
        <div className="h-2 w-2 bg-acid animate-flicker" />
        <div data-testid="auth-callback-status">
          {error ? t("auth.callback_failed") : t("auth.callback_signing_in")}
        </div>
      </div>
    </div>
  );
}
