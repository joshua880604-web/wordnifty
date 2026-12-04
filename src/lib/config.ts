const env = import.meta.env;
const analyticsId = env.PUBLIC_GA_ID ?? "G-Q7MFDDPF03";
export const integrations = {
  analytics: /^G-[A-Z0-9]+$/.test(analyticsId) ? analyticsId : "",
  adsense:
    env.PUBLIC_ENABLE_ADS === "true" &&
    /^ca-pub-\d{16}$/.test(env.PUBLIC_ADSENSE_CLIENT ?? "")
      ? env.PUBLIC_ADSENSE_CLIENT
      : "",
  contentSlot: /^\d+$/.test(env.PUBLIC_ADSENSE_CONTENT_SLOT ?? "")
    ? env.PUBLIC_ADSENSE_CONTENT_SLOT
    : "",
  verification: env.PUBLIC_GOOGLE_SITE_VERIFICATION ?? "",
  contactEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    env.PUBLIC_CONTACT_EMAIL ?? "",
  )
    ? env.PUBLIC_CONTACT_EMAIL
    : "joshua880604@gmail.com",
};
