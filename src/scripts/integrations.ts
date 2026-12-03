declare global {
  interface Window {
    dataLayer?: unknown[];
    adsbygoogle?: unknown[];
    wordniftySetAdConsent?: (allowed: boolean) => void;
  }
}
const ga = document.body.dataset.gaId;
let analyticsLoaded = false;
function loadAnalytics() {
  if (!ga || analyticsLoaded) return;
  analyticsLoaded = true;
  window.dataLayer ??= [];
  function gtag(..._args: unknown[]) {
    window.dataLayer!.push(arguments);
  }
  gtag("js", new Date());
  gtag("config", ga, {
    send_page_view: true,
    page_location: location.origin + location.pathname,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga)}`;
  document.head.append(script);
}
const banner = document.querySelector<HTMLElement>(".consent-banner");
const settings = document.querySelector<HTMLButtonElement>(".privacy-settings");
if (ga && banner) {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem("wordnifty-analytics-v1");
  } catch {
    /* Consent remains session-only when storage is blocked. */
  }
  banner.hidden = stored === "allow" || stored === "deny";
  if (stored === "allow") loadAnalytics();
  if (settings) {
    settings.hidden = false;
    settings.onclick = () => {
      banner.hidden = false;
    };
  }
  banner
    .querySelectorAll<HTMLButtonElement>("[data-consent]")
    .forEach((button) => {
      button.onclick = () => {
        const allowed = button.dataset.consent === "allow";
        try {
          localStorage.setItem(
            "wordnifty-analytics-v1",
            allowed ? "allow" : "deny",
          );
        } catch {
          /* User choice still applies in this session. */
        }
        banner.hidden = true;
        if (allowed) loadAnalytics();
        else if (analyticsLoaded) location.reload();
      };
    });
}
// Call this bridge only from the site's configured, Google-certified CMP.
// Ad scripts remain unloaded until that CMP supplies an affirmative decision.
let adsLoaded = false;
window.wordniftySetAdConsent = (allowed) => {
  if (!allowed) {
    if (adsLoaded) location.reload();
    return;
  }
  const client = document.body.dataset.adClient;
  if (!client || adsLoaded) return;
  const slots = document.querySelectorAll<HTMLElement>(
    ".ad-container[data-ad-slot]",
  );
  if (!slots.length) return;
  adsLoaded = true;
  slots.forEach((slot) => {
    slot.dataset.active = "true";
    const label = slot.querySelector<HTMLElement>("[data-ad-label]");
    if (label) label.hidden = false;
  });
  const script = document.createElement("script");
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  script.onload = () =>
    slots.forEach(() => {
      (window.adsbygoogle ??= []).push({});
    });
  document.head.append(script);
};
export {};
