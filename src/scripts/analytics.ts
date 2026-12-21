import type { ToolSlug } from "../data/tools";

declare global {
  interface Window {
    dataLayer?: unknown[];
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

const tools = new Set<string>([
  "word-unscrambler",
  "anagram-solver",
  "word-finder",
  "five-letter-word-helper",
] satisfies ToolSlug[]);
let enabled = false;
let initialized = false;

function measurementId() {
  const value = document.body.dataset.gaId ?? "";
  return /^G-[A-Z0-9]+$/.test(value) ? value : "";
}

function gtag(..._args: unknown[]) {
  (window.dataLayer ??= []).push(arguments);
}

function cleanUrl(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) ? url.origin + url.pathname : "";
  } catch {
    return "";
  }
}

function pageParameters() {
  return {
    page_location: cleanUrl(location.href),
    page_referrer: cleanUrl(document.referrer),
  };
}

export function enableAnalytics() {
  const id = measurementId();
  if (!id || initialized) return;
  enabled = true;
  initialized = true;
  window[`ga-disable-${id}`] = false;
  gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
  gtag("consent", "update", { analytics_storage: "granted" });
  gtag("config", id, {
    ...pageParameters(),
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  gtag("event", "page_view", {
    ...pageParameters(),
    page_title: document.title,
    send_to: id,
  });
  const script = document.createElement("script");
  script.id = "wordnifty-ga";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.append(script);
}

export function disableAnalytics() {
  enabled = false;
  const id = measurementId();
  if (id) window[`ga-disable-${id}`] = true;
  if (initialized) gtag("consent", "update", { analytics_storage: "denied" });
  const hostname = location.hostname;
  const domains = new Set([hostname]);
  if (hostname === "wordnifty.com" || hostname.endsWith(".wordnifty.com"))
    domains.add("wordnifty.com");
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.trim().split("=")[0];
    if (!/^_ga(?:_|$)/.test(name)) continue;
    const expired = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
    document.cookie = expired;
    for (const domain of domains) {
      document.cookie = `${expired}; Domain=${domain}`;
      document.cookie = `${expired}; Domain=.${domain}`;
    }
  }
  if (initialized) location.reload();
}

function countGroup(count: number) {
  if (!Number.isSafeInteger(count) || count < 0) return;
  if (count === 0) return "0";
  if (count === 1) return "1";
  if (count <= 10) return "2_to_10";
  if (count <= 50) return "11_to_50";
  if (count <= 100) return "51_to_100";
  if (count <= 500) return "101_to_500";
  return "over_500";
}

export function trackToolSearch(tool: ToolSlug, resultCount: number) {
  const group = countGroup(resultCount);
  if (!enabled || !tools.has(tool) || !group) return false;
  const parameters = {
    ...pageParameters(),
    send_to: measurementId(),
    tool_name: tool,
    result_group: group,
  };
  gtag("event", "tool_search", parameters);
  if (resultCount === 0) gtag("event", "tool_no_results", parameters);
  return true;
}

// The list responds on each keystroke. Record only the final result range
// after a pause, and never queue an action that predates consent.
let listTimer: ReturnType<typeof setTimeout> | undefined;
export function trackListFilter(resultCount?: number) {
  clearTimeout(listTimer);
  if (!enabled || resultCount === undefined) return;
  const group = countGroup(resultCount);
  if (!group) return;
  listTimer = setTimeout(() => {
    if (!enabled) return;
    gtag("event", "tool_list_filter", {
      ...pageParameters(),
      send_to: measurementId(),
      tool_name: "word-finder",
      result_group: group,
    });
  }, 400);
}

export function trackToolCopy(
  tool: ToolSlug,
  type: "single" | "all",
  count: number,
) {
  const group = countGroup(count);
  if (
    !enabled ||
    !tools.has(tool) ||
    !group ||
    count === 0 ||
    !["single", "all"].includes(type)
  )
    return;
  gtag("event", "tool_copy", {
    ...pageParameters(),
    send_to: measurementId(),
    tool_name: tool,
    copy_type: type,
    copy_group: group,
  });
}
