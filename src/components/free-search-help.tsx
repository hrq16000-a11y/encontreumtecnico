import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { LifeBuoy, X } from "lucide-react";
import { useRouterState } from "@tanstack/react-router";
import { showMobileQuickTabs } from "@/lib/navigation-safety";
// The complete wizard (regional hint, Supabase, drafts and validation) is only
// needed after an explicit help request. Keep the global event listener and
// floating CTA on public routes so cross-route requests and open drafts are preserved.
const LazyAssistanceFunnel = lazy(() =>
  import("./assistance-funnel").then(({ AssistanceFunnel }) => ({ default: AssistanceFunnel })),
);
import type { FreeHelpContext } from "@/lib/free-search-help";
import { resolvePublicHelpContext } from "@/lib/public-help-context";
import { useAssistanceViewport } from "@/hooks/use-assistance-viewport";
import { isolateAssistanceBackground, assistanceTabStops, restoreAssistanceFocus } from "@/lib/assistance-dialog-accessibility";

/** Global guided service intake. Opens on explicit request, including contextual zero-results CTAs.
 * No free phone reveal, payment bypass or external WhatsApp jump.
 */
export type IntakeWrapper = (context: FreeHelpContext, renderFunnel: (context: FreeHelpContext) => ReactNode) => ReactNode;

export function FreeSearchHelp({ showTrigger = true, wrapIntake }: { showTrigger?: boolean; wrapIntake?: IntakeWrapper } = {}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const match = useRouterState({ select: (state) => state.matches?.[state.matches.length - 1] });
  const hasMobileHelpTab = showMobileQuickTabs(pathname);
  // The technician Wizard has its own sticky mobile navigation at the bottom.
  // Keep the help dialog/event intact, but do not float a second CTA above it.
  const hasMobileTechnicianWizard = pathname === "/area-tecnico" || pathname === "/lp2/meu-perfil";
  const inAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState<FreeHelpContext>({});
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  // Historical LPs keep their existing presentation and draft scopes.
  const keyboardAware = !/^\/lp[234](?:\/|$)/.test(pathname);
  useAssistanceViewport(open && keyboardAware, overlayRef);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const trackedOpen = useRef(false);
  useEffect(() => {
    if (!open) { trackedOpen.current = false; return; }
    if (!trackedOpen.current) {
      trackedOpen.current = true;
      trackDiscoveryEvent("contact_funnel_opened");
    }
  }, [open]);
  useEffect(() => {
    const onRequest = (event: Event) => {
      if (!dialogRef.current?.contains(document.activeElement)) {
        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      const detail = (event as CustomEvent<FreeHelpContext>).detail;
      const explicit = detail && typeof detail === "object" ? detail : {};
      setContext(resolvePublicHelpContext(explicit, pathname, window.location.search, match));
      setOpen(true);
    };
    window.addEventListener("eut-open-free-help", onRequest);
    return () => window.removeEventListener("eut-open-free-help", onRequest);
  }, [pathname, match]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    const restoreBackground = keyboardAware && overlayRef.current ? isolateAssistanceBackground(overlayRef.current) : undefined;
    const guardFocus = (event: FocusEvent) => {
      const dialog = dialogRef.current;
      if (dialog && !dialog.contains(event.target as Node)) (closeRef.current ?? dialog).focus({ preventScroll: true });
    };
    if (keyboardAware) document.addEventListener("focusin", guardFocus);
    const key = (event: KeyboardEvent) => {
      if (keyboardAware && (event.defaultPrevented || event.isComposing)) return;
      if (event.key === "Escape") { setOpen(false); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const dialog = dialogRef.current;
      // Recalculate on each Tab: the lazy wizard changes its controls between steps.
      const focusable = keyboardAware ? assistanceTabStops(dialog) : Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      )).filter(element =>
        element.tabIndex >= 0 && !element.closest("[hidden], [inert]") &&
        window.getComputedStyle(element).display !== "none" &&
        window.getComputedStyle(element).visibility !== "hidden",
      );
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey ? active === first || !dialog.contains(active) : active === last || !dialog.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", key);
      document.removeEventListener("focusin", guardFocus);
      restoreBackground?.();
      if (keyboardAware) restoreAssistanceFocus(returnFocusRef.current, triggerRef.current);
      else if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true });
      else triggerRef.current?.focus({ preventScroll: true });
    };
  }, [open, keyboardAware]);
  // Mobile quick tabs expose help without a floating button covering results.
  // Preserve the floating action on pages without tabs and on desktop.
  return (
    <>
      {showTrigger && !inAdmin && <button type="button" ref={triggerRef} aria-haspopup="dialog"
        aria-expanded={open} aria-controls="eut-free-help-dialog"
        onClick={() => { returnFocusRef.current = triggerRef.current; setContext(resolvePublicHelpContext({ placement: "floating-help" }, pathname, window.location.search, match)); setOpen(true); }}
        className={"fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 min-h-12 items-center gap-2 rounded-full border border-white/30 bg-brand-navy px-4 py-3 text-sm font-bold text-white shadow-[0_14px_42px_-14px_rgba(7,28,57,.7)] transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none md:bottom-24 md:right-6 " + (hasMobileHelpTab || hasMobileTechnicianWizard ? "hidden md:inline-flex" : "inline-flex")}>
        <LifeBuoy className="h-5 w-5" aria-hidden="true" /> Preciso de ajuda
      </button>}
      {open && (
        <div ref={overlayRef} className={"fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/65 backdrop-blur-[3px] sm:items-center sm:p-4" + (keyboardAware ? " eut-assistance-viewport" : "")}
          onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section id="eut-free-help-dialog" ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true"
            aria-labelledby="eut-help-title"
            className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:max-w-xl sm:rounded-2xl">
            <div data-assistance-header className="relative shrink-0 bg-gradient-to-r from-brand-navy to-primary px-4 py-3 text-white sm:px-5">
              <button type="button" ref={closeRef} onClick={() => setOpen(false)}
                aria-label="Fechar atendimento" className="absolute right-3 top-2 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <h2 id="eut-help-title" className="pr-12 text-lg font-extrabold leading-tight text-white">Solicitar atendimento</h2>
              <p data-assistance-subtitle className="mt-1 pr-12 text-xs text-white/90">Descreva o problema; a equipe orientará você.</p>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain" data-assistance-scroll>
            <Suspense fallback={
              <div role="status" aria-live="polite" className="px-5 py-8 text-sm text-muted-foreground">
                Carregando atendimento seguro…
              </div>
            }>
              {wrapIntake ? wrapIntake(context, intakeContext =>
                <LazyAssistanceFunnel key={JSON.stringify(intakeContext)} context={intakeContext} onClose={() => setOpen(false)} />)
                : <LazyAssistanceFunnel key={JSON.stringify(context)} context={context} onClose={() => setOpen(false)} />}
            </Suspense>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
