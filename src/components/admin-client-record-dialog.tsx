import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import { useMunicipalities } from "@/hooks/use-municipalities";
import { BRAZIL_STATES, BRAZIL_STATE_NAMES } from "@/lib/service-taxonomy";
import { prepareAdminClientIntent, type ClientDraft } from "@/lib/admin-client-crud-intent";
import type { AdminCity } from "@/lib/admin-technician-crud-intent";
import {
  canCreateClientRecord, executeClientCommand, readClientRecord,
  type ClientRecord, type ClientRecordRpc, type PendingClientCommand,
} from "@/lib/admin-client-record-client";

import { AdminClientLinkProof } from "@/components/admin-client-link-proof";
import { CLIENT_LINK_PROOFS_ENABLED, canLinkClientRecord } from "@/lib/client-link-proof-client";

const db = supabase as unknown as SupabaseClient;
const rpc: ClientRecordRpc = (name, args) => db.rpc(name, args);
// Deployment opt-in, not an authorization boundary. Backend role checks remain mandatory.
// Must stay unset until the reviewed A1.2 + A1.3 SQL has been authorized and installed.
export const ADMIN_CLIENT_RECORDS_ENABLED = import.meta.env["VITE_EUT_ADMIN_CLIENT_RECORDS_ENABLED"] === "true";
const field = "min-h-11 min-w-0 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60";
const button = "min-h-11 rounded-lg border border-input px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-40";
type Action = ClientDraft["action"];
type Change = Extract<ClientDraft, { action: "create" }>["fields"]["phone"];
type ContactMode = Change["kind"];
const labels: Record<Action, string> = {
  create: "Cadastrar cliente", update: "Salvar edição", suspend: "Suspender ficha",
  reactivate: "Reativar ficha", archive: "Arquivar ficha", restore: "Restaurar ficha",
};

function validCity(value: unknown): value is AdminCity {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<AdminCity>;
  return typeof r.id === "number" && Number.isSafeInteger(r.id) && r.id > 0 &&
    typeof r.name === "string" && !!r.name.trim() && typeof r.uf === "string" && /^[A-Z]{2}$/.test(r.uf);
}

function ContactField({ label, type, existing, currentValue, mode, value, restricted, onMode, onValue }: {
  label: string; type: "email" | "tel"; existing: boolean; currentValue: string | null;
  mode: ContactMode; value: string; restricted: boolean;
  onMode: (mode: ContactMode) => void; onValue: (value: string) => void;
}) {
  return <div className="min-w-0 space-y-2">
    {existing && <>
      <p className="break-all text-sm"><strong>{label} atual:</strong> {currentValue ?? "Não informado"}</p>
      <label className="grid gap-1 text-sm">
        Ação do {label.toLowerCase()}
        <select className={field} value={mode} disabled={restricted}
          onChange={(event) => onMode(event.target.value as ContactMode)}>
          <option value="keep">Manter</option><option value="replace">Substituir</option>
          <option value="remove">Remover</option>
        </select>
      </label>
    </>}
    {(!existing || mode === "replace") && <label className="grid gap-1 text-sm">
      {label}{existing ? " novo" : " (opcional)"}
      <input className={field} type={type} maxLength={type === "email" ? 254 : 32}
        autoComplete="off" value={value} onChange={(event) => onValue(event.target.value)}
        disabled={restricted} />
    </label>}
  </div>;
}

export function AdminClientRecordDialog({ recordId, enabled = ADMIN_CLIENT_RECORDS_ENABLED, onClose, onRefresh, restoreFocus }: {
  recordId: string | null; enabled?: boolean; onClose: () => void; onRefresh: () => void;
  restoreFocus?: () => void;
}) {
  // The parent keys this dialog by exact identity. After a confirmed creation the
  // same dialog becomes an editor of the returned UUID; never a second create.
  const targetId = useRef(recordId);
  const mounted = useRef(false);
  const writing = useRef(false);
  const [baseline, setBaseline] = useState<ClientRecord | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [loadRevision, setLoadRevision] = useState(0);
  const [name, setName] = useState("");
  const [city, setCity] = useState<AdminCity | null>(null);
  const [searchUf, setSearchUf] = useState("");
  const cityChoiceId = useId();
  const ufChoiceId = useId();
  const [phoneMode, setPhoneMode] = useState<ContactMode>("keep");
  const [emailMode, setEmailMode] = useState<ContactMode>("keep");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [action, setAction] = useState<Action>(recordId ? "update" : "create");
  const [reason, setReason] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingClientCommand | null>(null);
  const [exitRequested, setExitRequested] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [proofNotice, setProofNotice] = useState(false);
  const locked = busy || pending !== null || proofOpen;
  const editingFields = action === "create" || action === "update";
  const { cities: catalog, loading: cityLoading, error: cityError, retry: retryCities } = useMunicipalities(enabled && ready && editingFields && !locked ? searchUf : "");
  const cities = catalog.filter((item) => validCity(item) && item.uf === searchUf);
  const cityOptions = cities.map((item) => ({ value: String(item.id), label: `${item.name}/${item.uf}`, displayLabel: item.name, keywords: item.name }));

  function fill(record: ClientRecord | null) {
    setBaseline(record);
    setName(record?.name ?? "");
    setCity(record?.city ?? null);
    setSearchUf(record?.city?.uf ?? "");
    setPhoneMode("keep"); setEmailMode("keep"); setPhone(""); setEmail("");
    setAction(record ? record.archived ? "restore" : "update" : "create");
    setReason(""); setAck(false);
  }

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setReady(false); setIssues([]); setSuccess(false); setLoading(enabled);
    if (!enabled) return;
    const id = targetId.current;
    void (async () => {
      const record = id ? await readClientRecord(rpc, id) : null;
      const allowed = id ? record !== null : await canCreateClientRecord(rpc);
      if (!current) return;
      if (allowed) { fill(record); setReady(true); }
      else {
        fill(null);
        setIssues(["Não foi possível confirmar a ficha/API e a autorização administrativa. Nenhum comando foi enviado."]);
      }
      setLoading(false);
    })();
    return () => { current = false; };
  }, [enabled, loadRevision]);

  async function run(command: PendingClientCommand) {
    if (!enabled || writing.current) return;
    writing.current = true;
    setBusy(true); setIssues([]); setSuccess(false); setProofNotice(false); setExitRequested(false);
    try {
      const outcome = await executeClientCommand(rpc, command);
      if (!mounted.current) return;
      if (outcome.kind === "confirmed") {
        targetId.current = outcome.record.recordId;
        fill(outcome.record);
        setPending(null); setReady(true); setSuccess(true);
        onRefresh();
      } else if (outcome.kind === "uncertain") {
        setPending(outcome.pending);
      } else {
        setPending(null); setIssues([outcome.message]);
        if (outcome.reload) setReady(false);
      }
    } finally {
      writing.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || !ready || loading || locked || writing.current) return;
    if (!editingFields && !ack) { setIssues(["Confirme a mudança de situação."]); return; }
    const contact = (mode: ContactMode, value: string): Change => {
      if (!baseline) return value.trim() ? { kind: "replace", value } : { kind: "keep" };
      return mode === "replace" ? { kind: "replace", value } : { kind: mode };
    };
    const fields = { name, cityId: city?.id ?? null, phone: contact(phoneMode, phone), email: contact(emailMode, email) };
    if (typeof globalThis.crypto?.randomUUID !== "function") {
      setIssues(["Não foi possível gerar uma chave de operação segura. Nenhuma gravação foi enviada."]); return;
    }
    const common = { requestId: globalThis.crypto.randomUUID(), reason };
    let draft: ClientDraft;
    if (action === "create" && targetId.current === null && !baseline)
      draft = { ...common, action: "create", fields };
    else if (baseline && action !== "create" && baseline.recordId === targetId.current) {
      const existing = { ...common, recordId: baseline.recordId, expectedRevision: baseline.revision };
      draft = action === "update" ? { ...existing, action, fields } : { ...existing, action };
    } else { setIssues(["Identidade divergente. Recarregue a ficha."]); return; }
    const prepared = prepareAdminClientIntent(draft, city ? [city] : [], baseline);
    if (!prepared.ok) { setIssues(prepared.issues); return; }
    void run({ intent: prepared.value, before: baseline });
  }

  const actions: Action[] = !baseline ? ["create"] : baseline.archived ? ["restore"]
    : ["update", ...(baseline.active ? ["suspend" as const] : baseline.contactRestricted || baseline.accountRestricted ? [] : ["reactivate" as const]), "archive"];
  function close() { if (!writing.current && !pending && !proofOpen) onClose(); }
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%_-_1rem)] max-w-xl overflow-y-auto overscroll-contain rounded-xl p-4 motion-reduce:animate-none sm:p-6"
      onEscapeKeyDown={(event) => { if (locked) event.preventDefault(); }}
      onInteractOutside={(event) => { if (locked) event.preventDefault(); }}
      onCloseAutoFocus={(event) => { if (restoreFocus) { event.preventDefault(); restoreFocus(); } }}>
      <DialogHeader className="pr-8 text-left">
        <DialogTitle>{targetId.current ? "Ficha administrativa de cliente" : "Novo cliente"}</DialogTitle>
        <DialogDescription>Ficha privada, sem criar conta de login, convite ou consentimento comercial.</DialogDescription>
      </DialogHeader>
      {!enabled && <p role="status">Editor ainda não habilitado neste ambiente.</p>}
      {loading && <p role="status">Confirmando autorização e ficha…</p>}
      {issues.length > 0 && <ul role="alert" className="space-y-1 rounded-lg border border-destructive/30 p-3 text-sm">
        {issues.map((issue) => <li key={issue}>{issue}</li>)}
      </ul>}
      {success && <p role="status" className="rounded-lg border border-primary/40 p-3 text-sm font-semibold">
        Operação salva e confirmada pela releitura da ficha.
      </p>}
      {enabled && !ready && !loading && !pending && <button type="button" className={button}
        onClick={() => setLoadRevision((n) => n + 1)}>Recarregar autorização e ficha</button>}
      {baseline && <div className="space-y-1 rounded-lg border p-3 text-xs">
        <p className="break-all">UUID: {baseline.recordId} · Revisão {baseline.revision}</p>
        <p>Situação: {baseline.archived ? "Arquivada" : baseline.active ? "Ativa" : "Suspensa"}</p>
        {baseline.authUserId && <p className="break-all">Conta vinculada: {baseline.authUserId}{baseline.accountExists ? "" : " (não localizada)"}. O estado da conta é independente da ficha.</p>}
        {baseline.accountRestricted && <p role="status">Conta vinculada exige revisão; esta ficha não pode ser reativada por este fluxo.</p>}
        {baseline.contactRestricted && <p role="status">Contato restrito — não pode ser substituído ou removido.</p>}
      </div>}
      {proofNotice && <p role="status" className="rounded-lg border border-primary/40 p-3 text-sm font-semibold">Vínculo salvo e confirmado pela releitura da ficha e da prova.</p>}
      {CLIENT_LINK_PROOFS_ENABLED && ready && baseline && !pending && canLinkClientRecord(baseline) && !proofOpen &&
        <button type="button" className={button} disabled={busy} onClick={() => { setProofNotice(false); setProofOpen(true); }}>Vincular conta existente</button>}
      {CLIENT_LINK_PROOFS_ENABLED && ready && baseline && proofOpen && !pending &&
        <AdminClientLinkProof record={baseline} key={baseline.recordId + ":" + baseline.revision}
          onLinked={(record) => { fill(record); setProofOpen(false); setProofNotice(true); onRefresh(); }}
          onExit={() => { setProofOpen(false); setLoadRevision((n) => n + 1); onRefresh(); }} />}
      {ready && !pending && !proofOpen && <form onSubmit={submit} className="min-w-0 space-y-4">
        <fieldset disabled={busy || !ready} className="min-w-0 space-y-3">
          {baseline && <label className="grid gap-1 text-sm font-semibold">Operação
            <select className={field} value={action} onChange={(event) => {
              setAction(event.target.value as Action); setReason(""); setAck(false); setIssues([]); setSuccess(false);
            }}>{actions.map((a) => <option key={a} value={a}>{labels[a]}</option>)}</select>
          </label>}
          {editingFields && <>
            <label className="grid gap-1 text-sm font-semibold">Nome do cliente
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoComplete="off" />
            </label>
            <div className="space-y-2">
              <p className="break-words text-sm"><strong>Município confirmado:</strong> {city ? `${city.name}/${city.uf} · IBGE ${city.id}` : "Não informado"}</p>
              {city && <button type="button" className={button} onClick={() => { setCity(null); }}>Remover município</button>}
              <label htmlFor={ufChoiceId} className="text-sm">UF para pesquisar município</label>
              <SearchableChoice id={ufChoiceId} value={searchUf} clearOnEdit={false}
                options={BRAZIL_STATES.map((uf) => ({ value: uf, label: `${BRAZIL_STATE_NAMES[uf]} (${uf})`, displayLabel: uf }))}
                className={field} onChange={(uf) => { if (BRAZIL_STATES.some((code) => code === uf)) setSearchUf(uf); }}
                placeholder="Digite o estado ou a UF" />
              {searchUf && cities.length > 0 && <>
                <label htmlFor={cityChoiceId} className="text-sm">Pesquisar município IBGE</label>
                <SearchableChoice key={searchUf} id={cityChoiceId} value={city?.uf === searchUf ? String(city.id) : ""}
                  clearOnEdit={false} options={cityOptions} className={field} placeholder="Digite o nome da cidade"
                  onChange={(value) => { const selected = cities.find((item) => String(item.id) === value); if (selected) setCity({ id: selected.id, name: selected.name, uf: selected.uf }); }} />
              </>}
              {cityLoading && <p role="status" className="text-xs">Carregando municípios…</p>}
              {cityError && <div role="alert" className="text-xs">Catálogo de municípios indisponível. <button type="button" className={button} onClick={retryCities}>Tentar novamente</button></div>}
              {searchUf && !cityLoading && !cityError && cities.length === 0 && <p className="text-xs">Nenhum município disponível para esta UF.</p>}
              <p className="text-xs text-muted-foreground">Pesquisar não altera a ficha: escolha um município da lista ou use Remover município.</p>
            </div>
            <ContactField label="WhatsApp/telefone" type="tel" currentValue={baseline?.phone ?? null}
              existing={!!baseline} restricted={!!baseline?.contactRestricted} mode={phoneMode} value={phone}
              onMode={setPhoneMode} onValue={setPhone} />
            <ContactField label="E-mail" type="email" currentValue={baseline?.email ?? null}
              existing={!!baseline} restricted={!!baseline?.contactRestricted} mode={emailMode} value={email}
              onMode={setEmailMode} onValue={setEmail} />
          </>}
          {!editingFields && <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-1" />
            Confirmo {labels[action].toLowerCase()} desta ficha. Isso não modifica contas nem libera contatos.
          </label>}
          <label className="grid gap-1 text-sm font-semibold">Justificativa administrativa
            <textarea className={field} value={reason} maxLength={400} rows={2} required onChange={(e) => setReason(e.target.value)}
              placeholder="Motivo, sem nome, telefone, e-mail ou links" />
          </label>
        </fieldset>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy || !ready || (!editingFields && !ack)}
            className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-40">
            {busy ? "Verificando gravação…" : labels[action]}
          </button>
          <button type="button" className={button} disabled={busy} onClick={close}>Fechar</button>
        </div>
      </form>}
      {pending && <div role="alert" className="space-y-3 rounded-lg border border-amber-600/50 p-3 text-sm">
        <p><strong>Resultado não confirmado.</strong> Não crie outra ficha para a mesma pessoa. A operação está preservada nesta janela.</p>
        <p className="break-all text-xs">Referência do comando: {pending.intent.requestId}</p>
        <button type="button" className={button} disabled={busy}
          onClick={() => void run(pending)}>
          {busy ? "Verificando…" : pending.receipt ? "Reconsultar ficha" : "Recuperar mesma operação"}
        </button>
        {!exitRequested ? <button type="button" className={button} disabled={busy}
          onClick={() => setExitRequested(true)}>Sair sem confirmação</button>
          : <div className="space-y-2">
            <p>A referência acima será perdida ao sair. Consulte o diretório antes de qualquer novo cadastro. Não há garantia de gravação ou reversão.</p>
            <button type="button" className={button} disabled={busy} onClick={() => { onRefresh(); onClose(); }}>
              Sair e revisar diretório
            </button>
            <button type="button" className={button} disabled={busy} onClick={() => setExitRequested(false)}>Continuar aqui</button>
          </div>}
      </div>}
    </DialogContent>
  </Dialog>;
}
