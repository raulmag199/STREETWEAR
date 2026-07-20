import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";
import { getSessionId, getConsent, setConsent } from "@/lib/api";
import { applyConsent } from "@/lib/analytics";
import { useT } from "@/i18n/LanguageContext";
import { COOKIES } from "@/constants/testIds";

const SEEN_KEY = "voidlab_cookie_choice_made";

export default function CookieConsent() {
  const { t } = useT();
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [prefs, setPrefs] = useState({ analytics: false, advertising: false, do_not_sell: false });

  useEffect(() => {
    (async () => {
      const sid = getSessionId();
      try {
        const remote = await getConsent(sid);
        setPrefs({
          analytics: !!remote.analytics,
          advertising: !!remote.advertising,
          do_not_sell: !!remote.do_not_sell,
        });
        applyConsent(remote);
      } catch {
        // ignore — banner will still show
      }
      if (!localStorage.getItem(SEEN_KEY)) {
        setVisible(true);
      }
    })();

    const reopen = () => setVisible(true);
    window.addEventListener("cookie-preferences:open", reopen);
    return () => window.removeEventListener("cookie-preferences:open", reopen);
  }, []);

  const persist = async (next) => {
    const sid = getSessionId();
    setPrefs(next);
    localStorage.setItem(SEEN_KEY, "1");
    setVisible(false);
    setCustomizing(false);
    try {
      await setConsent(sid, next);
      applyConsent(next);
    } catch {
      // consent still applies locally for this session even if the save fails
    }
  };

  const acceptAll = () => persist({ analytics: true, advertising: true, do_not_sell: false });
  const rejectAll = () => persist({ analytics: false, advertising: false, do_not_sell: true });
  const saveCustom = () => persist(prefs);

  if (!visible) return null;

  return (
    <div
      data-testid={COOKIES.banner}
      className="fixed bottom-0 inset-x-0 z-50 border-t border-white/15 bg-black/95 backdrop-blur px-4 py-5 md:px-8"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="flex items-start gap-3 mb-4">
          <Cookie className="h-5 w-5 text-acid shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display uppercase text-lg leading-none mb-1">{t("cookies.title")}</h3>
            <p className="font-mono text-xs text-white/60 leading-relaxed">{t("cookies.desc")}</p>
          </div>
          <button
            onClick={() => setVisible(false)}
            className="ml-auto text-white/40 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {customizing && (
          <div data-testid={COOKIES.customizePanel} className="mb-4 space-y-3 border border-white/10 p-4">
            <label className="flex items-center justify-between gap-4 font-mono text-xs text-white/70">
              <span>{t("cookies.necessary")}</span>
              <input type="checkbox" checked disabled className="accent-acid" />
            </label>
            <label className="flex items-center justify-between gap-4 font-mono text-xs text-white/70">
              <span>{t("cookies.analytics")}</span>
              <input
                type="checkbox"
                data-testid={COOKIES.analyticsToggle}
                checked={prefs.analytics}
                onChange={(e) => setPrefs({ ...prefs, analytics: e.target.checked })}
                className="accent-acid"
              />
            </label>
            <label className="flex items-center justify-between gap-4 font-mono text-xs text-white/70">
              <span>{t("cookies.advertising")}</span>
              <input
                type="checkbox"
                data-testid={COOKIES.advertisingToggle}
                checked={prefs.advertising}
                onChange={(e) =>
                  setPrefs({ ...prefs, advertising: e.target.checked, do_not_sell: !e.target.checked })
                }
                className="accent-acid"
              />
            </label>
            <p className="font-mono text-[10px] text-white/40 leading-relaxed pt-1">
              {t("cookies.do_not_sell_note")}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            onClick={acceptAll}
            data-testid={COOKIES.acceptAll}
            className="bg-acid text-black font-heavy uppercase tracking-widest px-5 py-2.5 text-xs hover:bg-acid-dim transition-colors"
          >
            {t("cookies.accept_all")}
          </button>
          <button
            onClick={rejectAll}
            data-testid={COOKIES.rejectAll}
            className="border border-white/25 text-white font-mono text-xs uppercase tracking-widest px-5 py-2.5 hover:bg-white hover:text-black transition-colors"
          >
            {t("cookies.reject_all")}
          </button>
          {customizing ? (
            <button
              onClick={saveCustom}
              data-testid={COOKIES.savePrefs}
              className="border border-acid text-acid font-mono text-xs uppercase tracking-widest px-5 py-2.5 hover:bg-acid hover:text-black transition-colors"
            >
              {t("cookies.save_prefs")}
            </button>
          ) : (
            <button
              onClick={() => setCustomizing(true)}
              data-testid={COOKIES.customize}
              className="text-white/60 font-mono text-xs uppercase tracking-widest px-5 py-2.5 underline hover:text-white"
            >
              {t("cookies.customize")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Reopen the banner from anywhere (e.g. a footer "Cookie preferences" link). */
export function openCookiePreferences() {
  window.dispatchEvent(new Event("cookie-preferences:open"));
}
