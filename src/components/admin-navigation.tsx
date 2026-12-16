import { createLink, Link } from "@tanstack/react-router";
import { forwardRef, useEffect, useRef, useState, type ComponentPropsWithRef } from "react";
import {
  LayoutDashboard,
  Wrench,
  UsersRound,
  ClipboardList,
  Megaphone,
  MailOpen,
  Tags,
  Archive,
  UserCheck,
  ChartNoAxesCombined,
  Menu,
  X,
  ShieldBan,
  PhoneCall,
  ChevronDown,
  Search,
  Star,
  Settings2,
} from "lucide-react";
import { ADMIN_SECTIONS, type AdminSection } from "@/lib/admin-sections";
import {
  ADMIN_NAV_FAVORITES_KEY,
  ADMIN_NAV_RECENT_KEY,
  ADMIN_NAV_COLLAPSED_KEY,
  ADMIN_NAV_GROUPS,
  matchingAdminNavKeys,
  nextAdminRecent,
  sanitizeAdminCollapsed,
  sanitizeAdminFavorites,
} from "@/lib/admin-navigation-preferences";
import { AdminGlobalSearch } from "@/components/admin-global-search";

const ICONS = {
  inicio: LayoutDashboard,
  configuracoes: Settings2,
  usuarios: UsersRound,
  tecnicos: Wrench,
  clientes: UsersRound,
  contas: ShieldBan,
  contatos: PhoneCall,
  solicitacoes: ClipboardList,
  patrocinadores: Megaphone,
  mensagens: MailOpen,
  catalogo: Tags,
  legado: Archive,
  reivindicacoes: UserCheck,
  metricas: ChartNoAxesCombined,
} satisfies Record<AdminSection, typeof LayoutDashboard>;

// TanStack Router sets aria-current on every active Link, including duplicate
// destinations in favorites, recent history and quick actions. Keep its SPA
// navigation behavior, but reserve aria-current for the canonical group link.
const ShortcutAnchor = forwardRef<HTMLAnchorElement, ComponentPropsWithRef<"a">>(
  function ShortcutAnchor(props, ref) {
    return <a {...props} aria-current={undefined} ref={ref} />;
  },
);
export const AdminShortcutLink = createLink(ShortcutAnchor);

export function AdminNavigation({ active }: { active: AdminSection }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moduleQuery, setModuleQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [favorites, setFavorites] = useState<AdminSection[]>([]);
  const [recent, setRecent] = useState<AdminSection[]>([]);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const mobileMenuButton = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    setMobileOpen(false);
    setModuleQuery("");
  }, [active]);
  useEffect(() => {
    const closeOnDesktop = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    closeOnDesktop();
    window.addEventListener("resize", closeOnDesktop);
    return () => window.removeEventListener("resize", closeOnDesktop);
  }, []);
  useEffect(() => {
    try {
      setFavorites(
        sanitizeAdminFavorites(
          JSON.parse(window.localStorage.getItem(ADMIN_NAV_FAVORITES_KEY) ?? "[]"),
        ),
      );
    } catch {
      setFavorites([]);
    }
    try {
      setRecent(
        sanitizeAdminFavorites(
          JSON.parse(window.sessionStorage.getItem(ADMIN_NAV_RECENT_KEY) ?? "[]"),
        ),
      );
    } catch {
      setRecent([]);
    }
    try {
      setCollapsed(
        sanitizeAdminCollapsed(
          JSON.parse(window.sessionStorage.getItem(ADMIN_NAV_COLLAPSED_KEY) ?? "{}"),
        ),
      );
    } catch {
      setCollapsed({});
    }
    setPreferencesLoaded(true);
  }, []);
  useEffect(() => {
    if (!preferencesLoaded) return;
    try {
      window.localStorage.setItem(ADMIN_NAV_FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Local storage may be unavailable in private browsing.
    }
  }, [favorites, preferencesLoaded]);
  useEffect(() => {
    if (!preferencesLoaded) return;
    setRecent((current) => nextAdminRecent(current, active));
  }, [active, preferencesLoaded]);
  useEffect(() => {
    if (!preferencesLoaded) return;
    try {
      window.sessionStorage.setItem(ADMIN_NAV_RECENT_KEY, JSON.stringify(recent));
    } catch {
      // Navigation remains usable if session storage is unavailable.
    }
  }, [recent, preferencesLoaded]);
  useEffect(() => {
    if (!preferencesLoaded) return;
    try {
      window.sessionStorage.setItem(ADMIN_NAV_COLLAPSED_KEY, JSON.stringify(collapsed));
    } catch {
      // Navigation remains usable if session storage is unavailable.
    }
  }, [collapsed, preferencesLoaded]);
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const drawer = drawerRef.current;
    drawer?.querySelector<HTMLElement>("[data-admin-drawer-close]")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (!drawer || !(event.target instanceof Node) || !drawer.contains(event.target)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.closest("[hidden]") && element.getAttribute("aria-hidden") !== "true");
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        drawer.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (window.innerWidth >= 1024) {
        drawer?.querySelector<HTMLElement>("#eut-admin-navigation")?.focus();
      } else {
        mobileMenuButton.current?.focus();
      }
    };
  }, [mobileOpen]);

  const hasQuery = moduleQuery.trim().length > 0;
  const matches = new Set(matchingAdminNavKeys(moduleQuery));
  const visibleFavorites = favorites.filter((key) => matches.has(key));
  const visibleRecent = recent.filter((key) => matches.has(key) && !favorites.includes(key));

  function toggleFavorite(key: AdminSection) {
    setFavorites((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : sanitizeAdminFavorites([...current, key]),
    );
  }

  function moduleLink(key: AdminSection, placement: "group" | "favorite" | "recent" = "group") {
    const item = ADMIN_SECTIONS.find((section) => section.key === key);
    if (!item) return null;
    const Icon = ICONS[item.key];
    // A favorited/recent module appears twice; only its canonical group link is current.
    const chosen = item.key === active && placement === "group";
    const favorite = favorites.includes(key);
    const linkClass =
      "flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
      (chosen ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent");
    const content = (
      <>
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{item.label}</span>
      </>
    );
    const NavLink = placement === "group" ? Link : AdminShortcutLink;
    return (
      <div
        key={`${placement}:${key}`}
        className="flex min-w-0 items-center gap-1 rounded-xl border border-transparent hover:border-border"
      >
        {key === "inicio" ? (
          <NavLink
            to="/admin"
            activeOptions={{ exact: true }}
            onClick={() => setMobileOpen(false)}
            aria-current={chosen ? "page" : undefined}
            className={linkClass}
          >
            {content}
          </NavLink>
        ) : (
          <NavLink
            to="/admin/$secao"
            params={{ secao: item.key }}
            activeOptions={{ exact: true }}
            onClick={() => setMobileOpen(false)}
            aria-current={chosen ? "page" : undefined}
            className={linkClass}
          >
            {content}
          </NavLink>
        )}
        <button
          type="button"
          onClick={() => toggleFavorite(key)}
          aria-pressed={favorite}
          aria-label={`${favorite ? "Remover" : "Adicionar"} ${item.label} ${favorite ? "dos" : "aos"} favoritos`}
          title={favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Star
            className={"h-4 w-4 " + (favorite ? "fill-amber-400 text-amber-600" : "")}
            aria-hidden="true"
          />
        </button>
      </div>
    );
  }
  return (
    <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <button
        ref={mobileMenuButton}
        type="button"
        aria-controls="eut-admin-navigation"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen((value) => !value)}
        className="mb-3 flex min-h-12 w-full items-center justify-between gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground lg:hidden"
      >
        <span className="flex min-w-0 items-center gap-2">
          {mobileOpen ? (
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          Menu administrativo
        </span>
        <span className="max-w-[42%] truncate text-xs text-primary-foreground/90">
          {active === "inicio"
            ? "Início"
            : ADMIN_SECTIONS.find((item) => item.key === active)?.label}
        </span>
      </button>

      <div
        className={
          mobileOpen
            ? "fixed inset-0 z-[40] lg:static lg:inset-auto lg:z-auto"
            : "hidden lg:block"
        }
      >
        {mobileOpen && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Fechar menu administrativo pelo fundo"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 z-[0] bg-slate-950/55 backdrop-blur-[1px] lg:hidden"
          />
        )}

        <div
          ref={drawerRef}
          role={mobileOpen ? "dialog" : undefined}
          aria-modal={mobileOpen ? true : undefined}
          aria-labelledby={mobileOpen ? "eut-admin-mobile-drawer-title" : undefined}
          tabIndex={mobileOpen ? -1 : undefined}
          className={
            mobileOpen
              ? "fixed inset-y-0 left-0 z-[1] flex w-[min(22rem,88vw)] flex-col overflow-y-auto rounded-r-2xl border-r border-border bg-card p-4 shadow-2xl lg:static lg:max-h-[calc(100dvh-7rem)] lg:w-auto lg:rounded-2xl lg:border lg:p-3 lg:shadow-sm"
              : "hidden lg:flex lg:max-h-[calc(100dvh-7rem)] lg:min-h-0 lg:flex-col lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-3 lg:shadow-sm"
          }
        >
          <div className="mb-3 flex items-center justify-between gap-3 border-b border-border pb-3 lg:hidden">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
                Central de comando
              </p>
              <h2 id="eut-admin-mobile-drawer-title" className="mt-1 text-sm font-bold text-foreground">
                Menu administrativo
              </h2>
            </div>
            <button
              data-admin-drawer-close
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Fechar menu administrativo"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="hidden border-b border-border px-2 pb-4 lg:block">
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
              Central de comando
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Módulos administrativos</p>
          </div>

          <AdminGlobalSearch />
        <nav
          id="eut-admin-navigation"
          aria-label="Menu administrativo"
          tabIndex={0}
          className={
            "mt-3 min-w-0 gap-3 overscroll-contain pb-2 [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary " +
            (mobileOpen ? "flex min-h-0 flex-col" : "hidden") +
            " lg:flex lg:flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
          }
        >
          <div className="relative min-w-0">
            <label
              htmlFor="eut-admin-module-filter"
              className="mb-1 block px-1 text-xs font-semibold text-muted-foreground"
            >
              Filtrar módulos do menu
            </label>
            <Search
              className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="eut-admin-module-filter"
              type="search"
              value={moduleQuery}
              onChange={(event) => setModuleQuery(event.target.value)}
              placeholder="Ex.: técnicos, mensagens"
              className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          {visibleFavorites.length > 0 && (
            <section
              aria-label="Atalhos favoritos"
              className="min-w-0 space-y-1 rounded-xl border border-primary/15 bg-primary/5 p-2"
            >
              <h2 className="flex items-center gap-2 px-2 py-1 text-xs font-bold uppercase tracking-wide text-primary">
                <Star className="h-3.5 w-3.5" aria-hidden="true" /> Favoritos
              </h2>
              {visibleFavorites.map((key) => moduleLink(key, "favorite"))}
            </section>
          )}
          {visibleRecent.length > 0 && (
            <section
              aria-label="Módulos acessados recentemente"
              className="min-w-0 space-y-1 rounded-xl border border-border/70 bg-muted/20 p-2"
            >
              <h2 className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Acessados recentemente
              </h2>
              {visibleRecent.map((key) => moduleLink(key, "recent"))}
            </section>
          )}
          {ADMIN_NAV_GROUPS.map((group) => {
            const keys = group.keys.filter((key) => matches.has(key));
            if (keys.length === 0) return null;
            const expanded = hasQuery || !collapsed[group.id];
            const contentId = `eut-admin-nav-${group.id}`;
            return (
              <section key={group.id} className="min-w-0 rounded-xl border border-border/70 p-1">
                <h2>
                  <button
                    type="button"
                    aria-controls={contentId}
                    aria-expanded={expanded}
                    disabled={hasQuery}
                    onClick={() =>
                      setCollapsed((current) => ({ ...current, [group.id]: !current[group.id] }))
                    }
                    className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  >
                    {group.title}
                    <ChevronDown
                      className={
                        "h-4 w-4 shrink-0 transition-transform " + (expanded ? "" : "-rotate-90")
                      }
                      aria-hidden="true"
                    />
                  </button>
                </h2>
                <div id={contentId} hidden={!expanded} className="min-w-0 space-y-1">
                  {keys.map((key) => moduleLink(key))}
                </div>
              </section>
            );
          })}
          {matches.size === 0 && (
            <p
              role="status"
              className="rounded-lg border border-border px-3 py-4 text-sm text-muted-foreground"
            >
              Nenhum módulo encontrado. Ajuste a pesquisa ou use a busca global acima.
            </p>
          )}
        </nav>
          <p className="mt-3 hidden border-t border-border px-2 pt-3 text-xs leading-5 text-muted-foreground lg:block">
            Somente contas com autorização administrativa podem acessar os dados. A navegação não
            concede permissões.
          </p>
        </div>
      </div>
    </aside>
  );
}
