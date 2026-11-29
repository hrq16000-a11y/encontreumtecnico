import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { ClientRecord } from "@/lib/admin-client-record-client";
import { canLinkClientRecord, executeLinkFinalize, findClientLinkProof, isExactUuid, issueClientLinkProof,
  prepareLinkFinalize, revokeClientLinkProof, type ClientLinkProof, type FinalizeIntent, type LinkRpc, type ProofLookup,
  type ProofMethod } from "@/lib/client-link-proof-client";

const rpcDefault: LinkRpc = (name, args) => (supabase as unknown as SupabaseClient).rpc(name, args);
const field = "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm";
const button = "min-h-11 rounded-lg border border-input px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-40";
const states = { pending: "Aguardando titular", accepted: "Aceita pelo titular", revoked: "Revogada", expired: "Expirada", consumed: "Consumida" };

export function AdminClientLinkProof({ record, rpc = rpcDefault, onLinked, onExit }: {
  record: ClientRecord; rpc?: LinkRpc;
  onLinked: (record: ClientRecord) => void; onExit: () => void;
}) {
  const [account, setAccount] = useState("");
  const [method, setMethod] = useState<ProofMethod | "">("");
  const [attested, setAttested] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [lookup, setLookup] = useState<ProofLookup | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<FinalizeIntent | null>(null);
  const [exit, setExit] = useState(false);
  const running = useRef(false);
  const uncertainPrior = useRef<string | null>(null);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const proof = lookup?.kind === "found" ? lookup.proof : null;
  const live = !!proof && (proof.state === "pending" || proof.state === "accepted");
  const terminal = proof?.state === "revoked" || proof?.state === "expired";
  const issueAllowed = !uncertain && (lookup?.kind === "missing" || terminal) && !!method && attested &&
    canLinkClientRecord(record) && isExactUuid(account);
  const finalizeAllowed = proof?.state === "accepted" && proof.ready && proof.revision === record.revision && confirm && !uncertain;
  function clearSecret() { setSecret(""); setShowSecret(false); }
  async function perform(task: () => Promise<void>) {
    if (running.current) return;
    running.current = true; setBusy(true);
    try { await task(); }
    finally { running.current = false; if (mounted.current) setBusy(false); }
  }
  // The parent deliberately keeps CRUD and close locked while this panel is open.
  // Leaving after an unresolved operation requires explicit acknowledgement.
  async function query() {
    if (!isExactUuid(account) || pending) return;
    clearSecret(); setConfirm(false);
    await perform(async () => {
      const result = await findClientLinkProof(rpc, record.recordId, account);
      if (!mounted.current) return;
      setLookup(result);
      if (result.kind === "found" && (result.proof.state === "revoked" || result.proof.state === "expired") && result.proof.id !== uncertainPrior.current) setUncertain(false);
    });
  }
  async function issue() {
    if (!issueAllowed || !method || pending) return;
    clearSecret(); setAttested(false); setConfirm(false);
    await perform(async () => {
      const result = await issueClientLinkProof(rpc, record, account, method, attested);
      if (!mounted.current) return;
      if (result.kind === "issued") { setLookup({ kind: "found", proof: result.proof }); setSecret(result.secret); }
      else { uncertainPrior.current = proof?.id ?? null; setLookup({ kind: "unavailable" }); setUncertain(true); }
    });
  }
  async function revoke() {
    if (!proof || !live || !confirm || pending) return;
    clearSecret(); setConfirm(false);
    await perform(async () => {
      const result = await revokeClientLinkProof(rpc, proof, true);
      if (!mounted.current) return;
      uncertainPrior.current = null; setLookup(result); setUncertain(result.kind !== "found");
    });
  }
  async function finalize(intent: FinalizeIntent) {
    clearSecret(); setConfirm(false); setPending(intent);
    await perform(async () => {
      const result = await executeLinkFinalize(rpc, intent);
      if (!mounted.current) return;
      if (result.kind === "confirmed") { setPending(null); onLinked(result.record); }
      else setPending(result.pending);
    });
  }
  function startFinalize() {
    if (!proof || !finalizeAllowed || pending || running.current || typeof globalThis.crypto?.randomUUID !== "function") return;
    const intent = prepareLinkFinalize(record, proof, globalThis.crypto.randomUUID(), confirm);
    if (intent) void finalize(intent);
  }
  return <section className="min-w-0 space-y-3 rounded-xl border border-primary/30 p-3" aria-label="Vínculo por prova de titularidade" data-ph-no-capture data-ph-no-record>
    <h3 className="font-semibold">Vincular conta existente</h3>
    <p className="text-xs text-muted-foreground">Copie o UUID da conta correta na central. Verifique a titularidade por canal já confiável ou presencialmente. Nunca vincule por nome, telefone ou e-mail coincidente. A ficha não cria login nem transfere consentimento.</p>
    <fieldset disabled={busy || !!pending} className="min-w-0 space-y-3">
      <label className="grid gap-1 text-sm">UUID exato da conta
        <input className={field} value={account} maxLength={36} autoComplete="off" spellCheck={false}
          disabled={uncertain || live || !!secret || proof?.state === "consumed"}
          onChange={(e) => { setAccount(e.target.value.trim().toLowerCase()); clearSecret(); setLookup(null); setAttested(false); setConfirm(false); }} />
      </label>
      <button type="button" className={button} disabled={!isExactUuid(account)} onClick={() => void query()}>Consultar prova</button>
      {lookup?.kind === "missing" && <p role="status" className="text-xs">Prova não localizada nesta consulta. Isso não descarta uma operação em andamento.</p>}
      {lookup?.kind === "unavailable" && <p role="alert" className="text-xs">Não foi possível confirmar a prova. Consulte novamente pelo mesmo UUID.</p>}
      {uncertain && <p role="alert" className="text-xs font-semibold">Resultado incerto. Não reemita o código; recupere a prova pelo par exato e revogue ou aguarde expiração confirmada.</p>}
      {proof && <div className="min-w-0 space-y-1 rounded-lg border p-2 text-xs">
        <p><strong>{states[proof.state]}</strong>{proof.revision !== record.revision ? " · revisão divergente" : ""}</p>
        <p className="break-all">Prova: {proof.id}</p><p>Expira: {new Date(proof.expiresAt).toLocaleString("pt-BR")}</p>
        {proof.state === "accepted" && !proof.ready && <p>Não elegível para finalizar. Revise a ficha e a sessão do titular.</p>}
      </div>}
      {secret && <div className="min-w-0 space-y-2 rounded-lg border p-2 text-xs" data-ph-no-capture data-ph-no-record>
        <p>O código aparece apenas nesta sessão. Entregue manualmente a referência da prova e o código pelo canal previamente verificado, nunca por link. Não há envio automático.</p>
        <label className="grid gap-1">Código de uso único
          <input className={field} type={showSecret ? "text" : "password"} value={secret} readOnly autoComplete="off" spellCheck={false} />
        </label>
        <button type="button" className={button} onClick={() => setShowSecret((v) => !v)}>{showSecret ? "Ocultar código" : "Mostrar código"}</button>
        <button type="button" className={button} onClick={clearSecret}>Descartar código da tela</button>
      </div>}
      {!uncertain && (lookup?.kind === "missing" || terminal) && <>
        <label className="grid gap-1 text-sm">Como verificou o titular?
          <select className={field} value={method} onChange={(e) => { setMethod(e.target.value as ProofMethod | ""); setAttested(false); }}>
            <option value="">Selecione</option><option value="verified_existing_channel">Canal independente já verificado</option>
            <option value="verified_in_person">Presencialmente</option>
          </select>
        </label>
        <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} />
          Verifiquei de forma independente que essa conta pertence ao titular desta ficha.</label>
        <button type="button" className={button} disabled={!issueAllowed} onClick={() => void issue()}>Emitir prova temporária</button>
      </>}
      {live && <>
        <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
          Confirmo que revisei esta prova, o UUID e a situação atual antes de revogar ou vincular.</label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!confirm} onClick={() => void revoke()}>Revogar prova</button>
          {proof?.state === "accepted" && <button type="button" className={button} disabled={!finalizeAllowed} onClick={startFinalize}>Confirmar vínculo</button>}
        </div>
      </>}
    </fieldset>
    {busy && <p role="status" className="text-xs">Verificando operação…</p>}
    {pending && <div role="alert" className="space-y-2 rounded-lg border p-2 text-xs">
      <p>Vínculo não confirmado. Não inicie outra operação. Referência:</p><p className="break-all">{pending.requestId}</p>
      <button type="button" className={button} disabled={busy} onClick={() => void finalize(pending)}>{pending.receiptKnown ? "Reconsultar vínculo" : "Recuperar mesma operação"}</button>
    </div>}
    {!exit ? <button type="button" className={button} disabled={busy} onClick={() => {
      if (pending || uncertain || secret) setExit(true);
      else onExit();
    }}>Voltar à ficha</button> : <div className="space-y-2 text-xs">
      <p>Ao sair, o código e a referência local serão descartados. Não há garantia de gravação ou reversão. Revise a ficha e consulte a prova por UUID antes de agir novamente.</p>
      <button type="button" className={button} disabled={busy} onClick={() => { clearSecret(); onExit(); }}>Sair e revisar ficha</button>
      <button type="button" className={button} onClick={() => setExit(false)}>Continuar aqui</button>
    </div>}
  </section>;
}
