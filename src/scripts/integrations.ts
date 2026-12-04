import { enableAnalytics, disableAnalytics } from "./analytics";
declare global {
  interface Window {
    adsbygoogle?: unknown[];
    wordniftySetAdConsent?: (allowed: boolean) => void;
  }
}
const ga = document.body.dataset.gaId;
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
  if (stored === "allow") enableAnalytics();
  else if (stored === "deny") disableAnalytics();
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
        if (allowed) enableAnalytics();
        else disableAnalytics();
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
