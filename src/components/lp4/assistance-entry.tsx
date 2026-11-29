import { useEffect, useState, type ReactNode } from "react";
import { readAssistanceDraft, matchingAssistanceDraft, clearAssistanceDraft, type AssistanceDraft } from "@/lib/assistance-draft";
import { openFreeHelp, type FreeHelpContext } from "@/lib/free-search-help";

const scopes = ["portal-lp4-geral", "portal-lp4-sintoma"] as const;
type Scope = typeof scopes[number];
const draftChanged = "eut-lp4-assistance-closed";
const labels: Record<Scope, string> = {
  "portal-lp4-geral": "Retomar atendimento",
  "portal-lp4-sintoma": "Retomar atendimento por sintoma",
};
function isLp4Scope(scope: FreeHelpContext["draftScope"]): scope is Scope {
  return scopes.some(item => item === scope);
}
function resumeContext(scope: Scope, draft: AssistanceDraft): FreeHelpContext {
  // Reopen the original intent exactly. The wizard itself restores edits,
  // current step, first attribution and protocol; the console stores no PII.
  return { ...draft.origin, draftScope: scope,
    placement: draft.attribution?.placement ?? (scope === "portal-lp4-sintoma" ? "lp4-console-sintoma" : "lp4-hero") };
}

/** Explicit resume from the LP4, even after reload (when free text in the console is gone).
 * Never show contact details, problem or protocol outside the private dialog. */
export function Lp4DraftResume() {
  const [available, setAvailable] = useState<Scope[]>([]);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const refresh = () => setAvailable(scopes.filter(scope => readAssistanceDraft(scope) !== null));
    refresh();
    window.addEventListener(draftChanged, refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener(draftChanged, refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  function resume(scope: Scope) {
    const draft = readAssistanceDraft(scope);
    if (!draft) {
      setAvailable(items => items.filter(item => item !== scope));
      setNotice("Este rascunho não está mais disponível nesta aba.");
      return;
    }
    setNotice("");
    openFreeHelp(resumeContext(scope, draft));
  }
  if (!available.length && !notice) return null;
  return <div className="lp4-draft-resume">
    {available.length > 0 && <><p>Rascunho nesta aba · até 45 min</p>
      <div>{available.map(scope => <button type="button" key={scope} aria-haspopup="dialog"
        className="lp4-search-text-button" onClick={() => resume(scope)}>{labels[scope]}</button>)}</div></>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}

/** Conflict gate inside the one canonical modal, before the wizard can overwrite
 * a different opening intent. A pending/unconfirmed protocol can't be replaced. */
export function Lp4AssistanceGate({ context, renderFunnel }: {
  context: FreeHelpContext;
  renderFunnel: (context: FreeHelpContext) => ReactNode;
}) {
  const scope = isLp4Scope(context.draftScope) ? context.draftScope : null;
  const [conflict] = useState(() => {
    const draft = scope ? readAssistanceDraft(scope) : null;
    // Legacy scoped drafts lack an origin: ask rather than silently reuse them.
    return draft && (!draft.origin || !matchingAssistanceDraft(draft, context)) ? draft : null;
  });
  const [chosen, setChosen] = useState<FreeHelpContext | null>(null);
  const [notice, setNotice] = useState("");
  function choose(replace: boolean) {
    if (!scope || !conflict) return;
    const current = readAssistanceDraft(scope);
    if (!current || current.requestId !== conflict.requestId || (replace && current.submissionUncertain)) {
      setNotice("O rascunho mudou ou não está mais disponível. Feche e reabra o atendimento para conferir.");
      return;
    }
    if (replace) clearAssistanceDraft(scope);
    setChosen(replace ? context : resumeContext(scope, current));
  }
  useEffect(() => () => { window.dispatchEvent(new Event(draftChanged)); }, []);
  // To resume legacy drafts (no origin), use their scope's original context.
  if (scope && conflict && !chosen) {
    return <div className="lp4-assistance-choice">
      <p className="lp4-assistance-kicker">Atendimento nesta aba</p>
      <h3>Você tem um pedido anterior</h3>
      <p>{conflict.submissionUncertain
        ? "Há um registro cuja confirmação está pendente. Retome o protocolo para conferir antes de tentar outro pedido neste fluxo."
        : "Retome o pedido anterior ou comece com as informações atuais. O pedido anterior ainda não foi confirmado."}</p>
      <button type="button" className="lp4-assistance-choice-primary" onClick={() => choose(false)}>
        Retomar pedido anterior
      </button>
      {!conflict.submissionUncertain && <button type="button" className="lp4-assistance-choice-secondary"
        onClick={() => choose(true)}>Começar novo pedido (substitui o rascunho)</button>}
      {notice && <p role="status">{notice}</p>}
      <p className="lp4-assistance-choice-note">Nada é enviado ao portal nesta escolha.</p>
    </div>;
  }
  return <>{renderFunnel(chosen ?? context)}</>;
}
