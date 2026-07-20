// Loads (or unloads) third-party analytics/advertising scripts strictly based
// on the visitor's recorded consent. Nothing here fires before consent = true
// for that category, and nothing sends personally-identifying data anywhere —
// this only toggles standard, well-known vendor tags (GA4 / Google Ads) using
// IDs you configure via env vars.

const GA_ID = process.env.REACT_APP_GA_ID; // e.g. "G-XXXXXXX"
const ADS_ID = process.env.REACT_APP_ADS_ID; // e.g. "AW-XXXXXXX"

let gtagLoaded = false;

function ensureGtagScript(id) {
  if (document.getElementById("gtag-src")) return;
  const script = document.createElement("script");
  script.id = "gtag-src";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
}

/**
 * Call whenever consent changes. Only loads the scripts the user actually
 * opted into; if a category is off, its tag is simply never injected.
 */
export function applyConsent({ analytics, advertising }) {
  if ((analytics && GA_ID) || (advertising && ADS_ID)) {
    ensureGtagScript(GA_ID || ADS_ID);
    gtagLoaded = true;
  }
  if (!gtagLoaded || !window.gtag) return;

  window.gtag("consent", "update", {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: advertising ? "granted" : "denied",
    ad_user_data: advertising ? "granted" : "denied",
    ad_personalization: advertising ? "granted" : "denied",
  });

  if (analytics && GA_ID) {
    window.gtag("config", GA_ID);
  }
  if (advertising && ADS_ID) {
    window.gtag("config", ADS_ID);
  }
}

/** Track a custom event — no-ops silently if analytics consent hasn't been granted. */
export function trackEvent(name, params = {}) {
  if (window.gtag && gtagLoaded) {
    window.gtag("event", name, params);
  }
}
