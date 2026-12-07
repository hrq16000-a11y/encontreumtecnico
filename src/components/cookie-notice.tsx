import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { HTTP_PRESENCE_READY } from "@/lib/visitor-http-presence";

const KEY = "eut-cookie-consent";
type Consent = { necessary: true; functional: boolean; analytics: boolean; advertising: boolean; presence: boolean };

/** The official shell uses a flow layout. Frozen LPs retain the default presentation. */
export function CookieNotice({ presentation = "fixed" }: { presentation?: "fixed" | "inline" } = {}) {
  const inline = presentation === "inline";
  const noticeRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [reopenRevision, setReopenRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const [presence, setPresence] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(KEY)) setOpen(true);
    function reopen() {
      if (inline) {
        const source = document.activeElement;
        if (source instanceof HTMLElement && !noticeRef.current?.contains(source)) {
          returnFocusRef.current = source;
        }
        setReopenRevision((revision) => revision + 1);
      }
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Consent>;
        setFunctional(saved.functional === true);
        setAnalytics(saved.analytics === true);
        setAdvertising(saved.advertising === true);
        setPresence(saved.presence === true);
      } catch {
        setFunctional(false);
        setAnalytics(false);
        setAdvertising(false);
        setPresence(false);
      }
      setCustom(true);
      setOpen(true);
    }
    window.addEventListener("eut-open-cookie-preferences", reopen);
    return () => window.removeEventListener("eut-open-cookie-preferences", reopen);
  }, [inline]);

  // Only an explicit request from the footer moves focus/scroll; first visit
  // never steals focus from search or forces a consent decision.
  useEffect(() => {
    if (!inline || !open || !reopenRevision) return;
    noticeRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    noticeRef.current?.focus({ preventScroll: true });
  }, [inline, open, reopenRevision]);

  useEffect(() => {
    if (!inline || open) return;
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (target?.isConnected) target.focus();
  }, [inline, open]);

  function save(c: Consent) {
    localStorage.setItem(KEY, JSON.stringify(c));
    window.dispatchEvent(new Event("eut-consent-changed"));
    if (inline && noticeRef.current?.contains(document.activeElement) && !returnFocusRef.current) {
      returnFocusRef.current = document.getElementById("conteudo-principal");
    }
    setOpen(false);
  }

  if (!open) return null;

  const buttonSize = inline
    ? "min-h-11 flex-1 px-3 sm:flex-none"
    : "h-9 px-4";
  const copy = (
    <>
        <p className="text-sm font-semibold text-foreground">Valorizamos sua privacidade</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Cookies necessários mantêm as funções essenciais. Opções separadas permitem recursos funcionais, análises,
          presença anônima {HTTP_PRESENCE_READY ? "consentida" : "(pausada até autorização de acesso)"} e publicidade aprovada (incluindo Google AdSense);
          você pode escolher as categorias e mudar de preferência a qualquer momento.{" "}
          <Link to="/cookies" className="text-primary underline">Política de cookies</Link>
          {" · "}
          <Link to="/privacidade" className="text-primary underline">Privacidade</Link>
        </p>
    </>
  );

  return (
    <div ref={noticeRef} role="dialog" aria-label="Aviso de cookies"
      tabIndex={inline ? -1 : undefined}
      className={inline
        ? "w-full shrink-0 scroll-mt-24 border-b border-border bg-background px-4 py-3 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary"
        : "fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background p-4 shadow-lg"}>
      <div className={inline && !custom
        ? "mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6"
        : "mx-auto max-w-6xl"}>
        {inline ? <div className="min-w-0">{copy}</div> : copy}

        {custom && (
          <div className="mt-3 space-y-2 rounded-md border border-border p-3 text-sm">
            <label className="flex items-center gap-2 text-muted-foreground">
              <input type="checkbox" checked disabled /> Necessários (sempre ativos)
            </label>
            <label className="flex items-center gap-2 text-foreground">
              <input type="checkbox" checked={functional} onChange={(e) => setFunctional(e.target.checked)} /> Funcionais
            </label>
            <label className="flex items-center gap-2 text-foreground">
              <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /> Análise
            </label>
            <label className="flex items-start gap-2 text-foreground">
              <input type="checkbox" checked={presence} onChange={(e) => setPresence(e.target.checked)} />
              <span>{HTTP_PRESENCE_READY
                ? "Presença online: contabiliza apenas a sua aba enquanto estiver visível e você permitir. Você pode desativar a opção a qualquer momento."
                : "Presença online (pausada): sua preferência fica salva, mas nenhuma aba é contabilizada enquanto a ingestão e leitura HTTP não forem autorizadas. Você pode desativar a opção a qualquer momento."}</span>
            </label>
            <label className="flex items-center gap-2 text-foreground">
              <input type="checkbox" checked={advertising} onChange={(e) => setAdvertising(e.target.checked)} /> Publicidade (AdSense e campanhas aprovadas)
            </label>
          </div>
        )}

        <div className={inline && !custom ? "mt-3 flex flex-wrap gap-2 lg:mt-0" : "mt-3 flex flex-wrap gap-2"}>
          {custom ? (
            <button type="button" onClick={() => save({ necessary: true, functional, analytics, advertising, presence })}
              className={buttonSize + " rounded-md border border-primary text-sm font-medium text-primary"}>
              Salvar minhas preferências
            </button>
          ) : (
            <button type="button" onClick={() => setCustom(true)}
              className={buttonSize + " rounded-md border border-primary text-sm font-medium text-primary"}>
              Personalizar
            </button>
          )}
          <button type="button" onClick={() => save({ necessary: true, functional: false, analytics: false, advertising: false, presence: false })}
            className={buttonSize + " rounded-md border border-primary text-sm font-medium text-primary"}>
            Rejeitar
          </button>
          <button type="button" onClick={() => save({ necessary: true, functional: true, analytics: true, advertising: true, presence: true })}
            className={buttonSize + " rounded-md bg-primary text-sm font-medium text-primary-foreground"}>
            Aceitar todos
          </button>
        </div>
      </div>
    </div>
  );
}
