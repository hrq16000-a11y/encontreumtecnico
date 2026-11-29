/** Isolate sibling branches, not the dialog's ancestor chain. Native inert also removes them from the accessibility tree. */
export function isolateAssistanceBackground(overlay: HTMLElement): () => void {
  const added = new Set<HTMLElement>();
  const parents: HTMLElement[] = [];
  for (let node: HTMLElement | null = overlay; node && node !== document.body; node = node.parentElement) {
    if (node.parentElement) parents.push(node.parentElement);
  }
  const sync = () => {
    for (let node: HTMLElement | null = overlay; node && node !== document.body; node = node.parentElement) {
      for (const sibling of Array.from(node.parentElement?.children ?? [])) {
        if (sibling === node || !(sibling instanceof HTMLElement) || sibling.matches("script,style,link,meta,template") || sibling.hasAttribute("inert")) continue;
        sibling.setAttribute("inert", "");
        added.add(sibling);
      }
    }
  };
  sync();
  // Include sibling content added by route updates or lazy loading while open.
  const observer = new MutationObserver(sync);
  parents.forEach(parent => observer.observe(parent, { childList: true }));
  return () => {
    observer.disconnect();
    added.forEach(node => node.removeAttribute("inert"));
  };
}

function visibleInTree(element: HTMLElement): boolean {
  if (!element.isConnected || element.closest("[hidden],[inert]")) return false;
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
    if (node instanceof HTMLDetailsElement && !node.open && node !== element) {
      const summary = Array.from(node.children).find(child => child.tagName === "SUMMARY");
      if (!summary?.contains(element)) return false;
    }
  }
  return true;
}

export function assistanceTabStops(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(
    'a[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex],[contenteditable="true"]',
  )).filter(element => !element.matches(":disabled") && visibleInTree(element) &&
    (element.tabIndex >= 0 || (!element.hasAttribute("tabindex") && (element.matches("details > summary:first-of-type,[contenteditable=true]")))))
    .sort((a, b) => (a.tabIndex > 0 ? a.tabIndex : Infinity) === (b.tabIndex > 0 ? b.tabIndex : Infinity)
      ? 0 : (a.tabIndex > 0 ? a.tabIndex : Infinity) - (b.tabIndex > 0 ? b.tabIndex : Infinity));
}

/** Restore the actual opener, or a visible route landmark when the opener vanished. */
export function restoreAssistanceFocus(opener: HTMLElement | null, fallback: HTMLElement | null): void {
  for (const element of [opener, fallback]) {
    if (element && element !== document.body && visibleInTree(element)) {
      element.focus({ preventScroll: true });
      if (document.activeElement === element) return;
    }
  }
  const main = document.querySelector<HTMLElement>("main");
  if (!main || !visibleInTree(main)) return;
  const previous = main.getAttribute("tabindex");
  main.setAttribute("tabindex", "-1");
  main.focus({ preventScroll: true });
  if (previous === null) main.removeAttribute("tabindex");
  else main.setAttribute("tabindex", previous);
}
