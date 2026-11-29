import { useEffect, type RefObject } from "react";

const KEYBOARD_REDUCTION = 96;
type ViewportMetrics = { width: number; height: number; offsetTop: number; offsetLeft: number; scale: number };
type LayoutMetrics = { width: number; height: number; expandedHeight: number };
type SheetViewport = { top: number; left: number; width: number; height: number; keyboard: boolean };

/** Only viewport geometry is read; never GPS, device identity or form values.
 * Pinch zoom remains native. The baseline accommodates resizes-content browsers. */
export function assistanceViewport(view: ViewportMetrics | null, layout: LayoutMetrics, editing: boolean): SheetViewport | null {
  if (!view || ![view.width, view.height, view.offsetTop, view.offsetLeft, view.scale].every(Number.isFinite)
    || view.width <= 0 || view.height <= 0 || Math.abs(view.scale - 1) > 0.02) return null;
  const keyboard = editing && Math.max(layout.height, layout.expandedHeight) - view.height >= KEYBOARD_REDUCTION;
  if (layout.width >= 640 && !keyboard) return null;
  return { top: Math.max(0, view.offsetTop), left: Math.max(0, view.offsetLeft),
    width: view.width, height: view.height, keyboard };
}

function isEditable(element: Element | null): element is HTMLElement {
  return element instanceof HTMLElement && element.matches(
    'textarea:not(:disabled):not([readonly]), input:not(:disabled):not([readonly]):not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="range"]):not([type="file"]), [contenteditable="true"]',
  );
}

/** Keep the focused field in the *inner* scroll area, never scroll the page.
 * Where space permits, include the first visible autocomplete suggestion. */
function revealField(overlay: HTMLElement) {
  const field = document.activeElement;
  if (!isEditable(field) || !overlay.contains(field)) return;
  const scroll = field.closest<HTMLElement>("[data-assistance-scroll]");
  if (!scroll) return;
  const visible = scroll.getBoundingClientRect();
  const focused = field.getBoundingClientRect();
  if (!visible.height || !focused.height) return;
  const margin = 8;
  let bottom = focused.bottom;
  const firstOption = field.closest("[data-searchable-choice]")?.querySelector<HTMLElement>('[data-choice-suggestions] [role="option"]');
  const option = firstOption?.getBoundingClientRect();
  if (option?.height && option.bottom - focused.top + 2 * margin <= visible.height) bottom = Math.max(bottom, option.bottom);
  const top = visible.top + margin;
  const limit = visible.bottom - margin;
  if (focused.top < top) scroll.scrollTop += focused.top - top;
  else if (bottom > limit) scroll.scrollTop += Math.min(bottom - limit, focused.top - top);
}

/** One shared modal/sheet; no remount, no body scroll or data changes on resize. */
export function useAssistanceViewport(active: boolean, overlayRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!active || !overlay) return;
    const viewport = window.visualViewport;
    let frame: number | null = null;
    let previousWidth = window.innerWidth;
    let keyboardLatched = false;
    let expandedHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
    // Do not set height on desktop at rest or during user pinch zoom.
    const reset = () => {
      for (const property of ["top", "left", "right", "bottom", "width", "height", "--eut-assistance-visible-height"]) overlay.style.removeProperty(property);
      delete overlay.dataset["keyboardOpen"];
    };
    const update = () => {
      frame = null;
      const width = window.innerWidth;
      const height = Math.max(window.innerHeight, document.documentElement.clientHeight);
      const editing = isEditable(document.activeElement) && overlay.contains(document.activeElement);
      if (Math.abs(previousWidth - width) > 40) { expandedHeight = height; keyboardLatched = false; }
      else if (!editing) expandedHeight = Math.max(expandedHeight, height);
      previousWidth = width;
      const metrics = assistanceViewport(viewport, { width, height, expandedHeight }, editing || keyboardLatched);
      keyboardLatched = metrics?.keyboard ?? false;
      if (metrics) {
        Object.assign(overlay.style, { top: metrics.top + "px", left: metrics.left + "px", right: "auto",
          bottom: "auto", width: metrics.width + "px", height: metrics.height + "px" });
        overlay.style.setProperty("--eut-assistance-visible-height", metrics.height + "px");
        overlay.dataset["keyboardOpen"] = String(metrics.keyboard);
        if (metrics.keyboard || metrics.height <= 480) revealField(overlay);
      } else {
        reset();
        // Older browsers may resize the layout viewport instead.
        if (height <= 480) revealField(overlay);
      }
    };
    const schedule = () => { if (frame === null) frame = window.requestAnimationFrame(update); };
    update();
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    overlay.addEventListener("focusin", schedule);
    overlay.addEventListener("focusout", schedule);
    overlay.addEventListener("input", schedule);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      overlay.removeEventListener("focusin", schedule);
      overlay.removeEventListener("focusout", schedule);
      overlay.removeEventListener("input", schedule);
      reset();
    };
  }, [active, overlayRef]);
}
