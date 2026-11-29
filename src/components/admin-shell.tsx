import { useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { Link, useNavigate } from "@tanstack/react-router";
import { ExternalLink, LogOut, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { googleIdentityHint } from "@/lib/google-identity-hint";
import { adminModuleTitle, type AdminSection } from "@/lib/admin-sections";

export function AdminShell({
  section,
  user,
  children,
}: {
  section: AdminSection;
  user: User | null;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const identity = user ? googleIdentityHint(user) : null;
  const identityName = identity?.fullName || identity?.email || "Administrador";
  const initial = identityName.trim().slice(0, 1).toLocaleUpperCase("pt-BR") || "A";

  async function handleLogout() {
    if (logoutPending) return;
    setLogoutPending(true);
    setLogoutError("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      await navigate({ to: "/entrar", replace: true });
    } catch {
      setLogoutError("Não foi possível encerrar a sessão. Tente novamente.");
    } finally {
      setLogoutPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30 text-foreground">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Ir para o conteúdo administrativo
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950 text-slate-100 shadow-sm">
        <div className="mx-auto flex h-[60px] max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to="/admin"
            aria-label="Encontre um Técnico — painel administrativo"
            className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-bold sm:text-base">Encontre um Técnico</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Painel administrativo
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Ver site</span>
            </a>

            {identity && (
              <div className="hidden min-w-0 items-center gap-2 md:flex" aria-label="Administrador autenticado">
                {identity.avatarUrl ? (
                  <img
                    src={identity.avatarUrl}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full border border-white/20 object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-xs font-bold">
                    {initial}
                  </span>
                )}
                <span className="max-w-40 truncate text-sm font-medium text-slate-200">{identityName}</span>
              </div>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={logoutPending}
                aria-label="Sair da administração"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{logoutPending ? "Saindo…" : "Sair"}</span>
              </button>
            ) : (
              <Link
                to="/entrar"
                className="inline-flex min-h-10 items-center rounded-lg bg-white px-3 text-sm font-bold text-slate-950 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Entrar
              </Link>
            )}
          </div>
        </div>
      </header>

      <div
        id="admin-main"
        tabIndex={-1}
        className="mx-auto max-w-[1600px] px-4 py-6 outline-none sm:px-6"
      >
        <nav aria-label="Caminho de navegação" className="mb-3">
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            {section === "inicio" ? (
              <li aria-current="page" className="font-semibold text-foreground">Visão geral</li>
            ) : (
              <>
                <li>
                  <Link
                    to="/admin"
                    className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Visão geral
                  </Link>
                </li>
                <li aria-hidden="true" className="text-muted-foreground">/</li>
                <li aria-current="page" className="font-semibold text-foreground">
                  {adminModuleTitle(section)}
                </li>
              </>
            )}
          </ol>
        </nav>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
              Encontre um Técnico / Gestão
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {adminModuleTitle(section)}
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Ambiente administrativo protegido, separado da navegação pública.
            </p>
          </div>
        </div>

        {logoutError && (
          <p role="alert" className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {logoutError}
          </p>
        )}

        {children}
      </div>
    </div>
  );
}
