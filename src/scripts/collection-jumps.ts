// An async result list can change the height above a section while the browser
// is scrolling to its hash. Defer that explicit jump until the list settles.
const jumps = document.querySelector<HTMLElement>(".collection-jumps");
const resultPanel = document.querySelector<HTMLElement>(".tool-app .result-panel");
if (jumps && resultPanel) {
  let pending: HTMLElement | undefined;
  const targets = new Map<string, HTMLElement>();
  for (const link of jumps.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
    const hash = link.getAttribute("href")!;
    const target = document.getElementById(hash.slice(1));
    if (!target) continue;
    targets.set(hash, target);
    link.addEventListener("click", (event) => {
      if (resultPanel.getAttribute("aria-busy") !== "true") return;
      event.preventDefault();
      history.pushState(null, "", hash);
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
