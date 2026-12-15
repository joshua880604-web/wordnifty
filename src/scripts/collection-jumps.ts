// An async result list can change the height above a section while the browser
// is scrolling to its hash. Check the destination again when the list settles.
const jumps = document.querySelectorAll<HTMLAnchorElement>(
  '.collection-jumps a[href^="#"], .five-letter-tools a[href="#browse-heading"]',
);
const resultPanel = document.querySelector<HTMLElement>(".tool-app .result-panel");
if (jumps.length && resultPanel) {
  let pending: HTMLElement | undefined;
  const targets = new Map<string, HTMLElement>();
  for (const link of jumps) {
    const hash = link.getAttribute("href")!;
    const target = document.getElementById(hash.slice(1));
    if (!target) continue;
    if (target.id === "five-letter-finder") continue;
    targets.set(hash, target);
    link.addEventListener("click", () => {
      if (resultPanel.getAttribute("aria-busy") !== "true") return;
      pending = target;
    });
  }
  if (targets.has(location.hash) && (resultPanel.getAttribute("aria-busy") === "true" ||
      resultPanel.querySelector(".result-title")?.textContent?.trim() === "Your words will appear here"))
    pending = targets.get(location.hash);
  new MutationObserver(() => {
    if (!pending || resultPanel.getAttribute("aria-busy") === "true") return;
    const target = pending;
    pending = undefined;
    // Allow layout and the browser's pending fragment/scroll anchoring update
    // to finish before applying the final position.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (location.hash === `#${target.id}`) target.scrollIntoView({ behavior: "instant" });
    }));
  }).observe(resultPanel, { attributes: true, attributeFilter: ["aria-busy"] });
}
