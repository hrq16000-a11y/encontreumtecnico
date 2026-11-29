import { useState } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

export type WorkspaceDestination<K extends string> = {
  key: K;
  label: string;
  description: string;
  icon: LucideIcon;
  href: string;
  primary?: boolean;
};

type WorkspaceGroup<K extends string> = {
  name: string;
  destinations: readonly WorkspaceDestination<K>[];
};

/** Navigation only: the parent owns permissions, account state and actual views. */
export function AccountWorkspaceNavigation<K extends string>({
  active,
  groups,
  label,
  onChange,
}: {
  active: K;
  groups: readonly WorkspaceGroup<K>[];
  label: string;
  onChange: (key: K) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const destinations = groups.flatMap((group) => group.destinations);
  const current = destinations.find((item) => item.key === active);
  const primary = destinations.filter((item) => item.primary);
  const secondary = destinations.filter((item) => !item.primary);
  const secondarySelected = secondary.some((item) => item.key === active);

  function destination(item: WorkspaceDestination<K>, mobile: boolean) {
    const Icon = item.icon;
    const selected = item.key === active;
    return (
      <a
        key={item.key}
        href={item.href}
        aria-current={selected ? "page" : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          onChange(item.key);
          if (mobile) setExpanded(false);
          // Wait for the parent to render the new anchor before moving focus.
          window.requestAnimationFrame(() => {
            const pane = document.getElementById(item.href.slice(1));
            pane?.focus({ preventScroll: true });
            pane?.scrollIntoView?.({ block: "start" });
          });
        }}
        className={
          "flex min-w-0 items-center rounded-xl border text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
          (mobile
            ? "min-h-16 flex-col justify-center gap-1 px-1.5 py-2 text-center "
            : "min-h-14 gap-3 px-3 py-2 ") +
          (selected
            ? "border-primary bg-primary text-primary-foreground font-bold shadow-sm"
            : "border-transparent text-foreground hover:border-border hover:bg-accent")
        }
      >
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">
          <span
            className={
              "block font-semibold " + (mobile ? "text-xs leading-tight" : "text-sm leading-tight")
            }
          >
            {item.label}
          </span>
          {!mobile && (
            <span
              className={
                "mt-1 block text-xs leading-4 " +
                (selected ? "text-primary-foreground/90" : "text-muted-foreground")
              }
            >
              {item.description}
            </span>
          )}
        </span>
      </a>
    );
  }

  return (
    <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <nav
        aria-label={label}
        className="rounded-2xl border border-border bg-card p-3 shadow-sm lg:p-4"
      >
        <div className="lg:hidden">
          <div className="mb-2 px-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Sua área</p>
            <p className="text-sm font-semibold text-foreground">{current?.label}</p>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {primary.map((item) => destination(item, true))}
          </div>
          {secondary.length > 0 && (
            <>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
                className={
                  "mt-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring " +
                  (secondarySelected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border text-foreground")
                }
              >
                {expanded
                  ? "Ocultar outras áreas"
                  : secondarySelected
                    ? "Outras áreas · " + current?.label
                    : "Mais áreas"}
                <ChevronDown
                  className={
                    "h-4 w-4 shrink-0 motion-safe:transition-transform " +
                    (expanded ? "rotate-180" : "")
                  }
                  aria-hidden="true"
                />
              </button>
              {expanded && (
                <div className="mt-2 grid grid-cols-2 gap-1">
                  {secondary.map((item) => destination(item, true))}
                </div>
              )}
            </>
          )}
        </div>
        <div className="hidden lg:block">
          {groups.map((group, index) => (
            <div key={group.name} className={index ? "mt-4 border-t border-border pt-3" : ""}>
              <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-widest text-primary">
                {group.name}
              </p>
              <div className="grid gap-1">
                {group.destinations.map((item) => destination(item, false))}
              </div>
            </div>
          ))}
        </div>
      </nav>
    </aside>
  );
}
