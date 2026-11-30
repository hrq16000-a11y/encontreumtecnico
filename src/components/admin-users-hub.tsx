import { Link } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Fragment, lazy, Suspense, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ShieldCheck, UsersRound, UserPlus, MailPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminAccountsManager } from "@/components/admin-accounts-manager";
import { AdminClientRecordDialog, ADMIN_CLIENT_RECORDS_ENABLED } from "@/components/admin-client-record-dialog";
import { linkedClientRecord, manualClientId } from "@/lib/admin-client-record-client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const USER_TABS = [
  { key: "todos", label: "Todos" },
  { key: "admins", label: "Admins" },
  { key: "clientes", label: "Clientes" },
  { key: "tecnicos", label: "Técnicos" },
] as const;
// Transitional access to the existing administrative tools; no records or roles are split.
const USER_MANAGEMENT_TOOLS = [
  { section: "tecnicos", label: "Gestão detalhada de técnicos" },
  { section: "clientes", label: "Gestão detalhada de clientes" },
  { section: "contas", label: "Bloqueios e auditoria de contas" },
  { section: "contatos", label: "Contatos e dados cadastrais" },
  { section: "legado", label: "Revisão de cadastros anteriores" },
  { section: "reivindicacoes", label: "Revisão de vínculos" },
] as const;
type UserTab = typeof USER_TABS[number]["key"];

function validUserTab(value: string | null): UserTab {
  return USER_TABS.find((tab) => tab.key === value)?.key ?? "todos";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type CreationTarget = { type: "technician"; sourceId: string } | { type: "client" };
type ManagedTarget =
  | { type: "account" | "portal"; id: string }
  | { type: "legacy"; kind: "candidate" | "employer"; id: number };

function historicalTarget(recordKey: string | undefined): ManagedTarget | null {
  const match = /^wp:(candidate|employer):([1-9][0-9]{0,8})$/.exec(recordKey ?? "");
  return match ? { type: "legacy", kind: match[1] as "candidate" | "employer", id: Number(match[2]) } : null;
}

type AdminUserRole = { user_id: string; created_at: string };
type AdminUserProfile = { id: string; full_name: string | null };
const PAGE_SIZES = [20, 30, 50, 100] as const;
type PageSize = typeof PAGE_SIZES[number];

function PageSizeSelect({ value, onChange }: { value: PageSize; onChange: (value: PageSize) => void }) {
  return <label className="grid min-w-0 gap-1 text-sm font-semibold">
    Por página
    <select value={value} onChange={(event) => {
      const selected = PAGE_SIZES.find((size) => size === Number(event.target.value));
      if (selected) onChange(selected);
    }} className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground">
      {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
    </select>
  </label>;
}

/** Uses the existing admin-authorized user_roles/profiles RLS policies; no role mutations. */
function AdminUsersList({ openAccount, returnRevision }: { openAccount: (id: string) => void; returnRevision: number }) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [oldestFirst, setOldestFirst] = useState(false);
  const [refreshRevision, setRefreshRevision] = useState(0);
  const [rows, setRows] = useState<Array<AdminUserRole & { name: string }>>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setRows([]);
    setTotal(null);
    setError(false);
    void (async () => {
      try {
        const result = await supabase.from("user_roles")
          .select("user_id,created_at", { count: "exact" }).eq("role", "admin")
          .order("created_at", { ascending: oldestFirst }).order("user_id", { ascending: true })
          .range(page * pageSize, (page + 1) * pageSize - 1);
        if (result.error) throw result.error;
        const roles = (result.data ?? []) as AdminUserRole[];
        if (active && page > 0 && roles.length === 0) { setPage(0); return; }
        const ids = roles.map((item) => item.user_id);
        const profiles = ids.length
          ? await supabase.from("profiles").select("id,full_name").in("id", ids)
          : { data: [] as AdminUserProfile[], error: null };
        if (profiles.error) throw profiles.error;
        const names = new Map((profiles.data as AdminUserProfile[]).map((profile) => [profile.id, profile.full_name]));
        if (active) {
          setRows(roles.map((item) => ({ ...item, name: names.get(item.user_id) || "Administrador" })));
          setTotal(result.count ?? null);
        }
      } catch {
        if (active) { setRows([]); setTotal(null); setError(true); }
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [page, pageSize, oldestFirst, refreshRevision, returnRevision]);

  return <section aria-label="Usuários administradores" className="space-y-4">
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
      <h3 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="h-5 w-5" aria-hidden="true" /> Administradores</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Os papéis são consultados pelas permissões já existentes. Mudanças de privilégio e banimentos de administradores não estão disponíveis pelo CRUD atual.</p>
    </div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 gap-1 text-sm font-semibold">
        Ordenação
        <select value={oldestFirst ? "antigos" : "recentes"} onChange={(event) => {
          setRows([]); setLoading(true); setPage(0); setOldestFirst(event.target.value === "antigos");
        }} className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground">
          <option value="recentes">Mais recentes</option><option value="antigos">Mais antigos</option>
        </select>
      </label>
      <PageSizeSelect value={pageSize} onChange={(value) => { setRows([]); setLoading(true); setPage(0); setPageSize(value); }} />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-sm text-muted-foreground">{loading ? "Consultando administradores…" : error ? "Consulta indisponível" : total === null ? "Total indisponível" : `${total} administrador(es) · página ${page + 1} de ${Math.max(1, Math.ceil(total / pageSize))} · ${rows.length} exibido(s)`}</p>
      <button type="button" disabled={loading}
        onClick={() => setRefreshRevision((revision) => revision + 1)}
        className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold hover:bg-accent disabled:opacity-40">
        {error ? "Tentar novamente" : "Atualizar lista"}
      </button>
    </div>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm">Não foi possível consultar os administradores com a permissão atual.</p>}
    {!error && !loading && rows.length === 0 && <p className="text-sm text-muted-foreground">Nenhum administrador encontrado nesta página.</p>}
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full text-left text-sm" aria-label="Administradores cadastrados">
        <thead className="bg-muted/40 text-xs text-muted-foreground">
          <tr><th scope="col" className="p-3">Administrador</th><th scope="col" className="p-3 text-right">Ação</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((item) => <tr key={item.user_id}>
            <td className="min-w-0 p-3"><strong className="font-semibold">{item.name}</strong><p className="break-all text-xs text-muted-foreground">ID {item.user_id}</p></td>
            <td className="p-3 text-right"><button type="button" onClick={() => openAccount(item.user_id)}
              className="min-h-10 rounded-lg border border-input px-3 text-xs font-semibold hover:bg-accent">Consultar conta</button></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <nav aria-label="Paginação de administradores" className="flex flex-wrap gap-2">
      <button type="button" disabled={loading || page === 0} onClick={() => { setRows([]); setLoading(true); setPage(0); }} className="min-h-11 rounded-lg border border-input px-4 disabled:opacity-40">Primeira</button>
      <button type="button" disabled={loading || page === 0} onClick={() => { setRows([]); setLoading(true); setPage((value) => value - 1); }} className="min-h-11 rounded-lg border border-input px-4 disabled:opacity-40">Anterior</button>
      <button type="button" disabled={loading || total === null || (page + 1) * pageSize >= total} onClick={() => { setRows([]); setLoading(true); setPage((value) => value + 1); }} className="min-h-11 rounded-lg border border-input px-4 disabled:opacity-40">Próximo</button>
    </nav>
  </section>;
}

const adminDb = supabase as unknown as SupabaseClient;
const AdminRegistryRecordInlineEditor = lazy(() => import("@/components/admin-registry-record-inline-editor")
  .then((module) => ({ default: module.AdminRegistryRecordInlineEditor })));
const AdminTechnicianManager = lazy(() => import("@/components/admin-technician-manager")
  .then((module) => ({ default: module.AdminTechnicianManager })));
const LegacyReviewQueue = lazy(() => import("@/components/legacy-review-queue")
  .then((module) => ({ default: module.LegacyReviewQueue })));
type UnifiedRole = "todos" | "tecnico" | "cliente";
type UnifiedCursor = { after_name: string; after_key: string };
type LinkedIdentity = {
  record_key?: string; user_key?: string; name?: string; role?: string;
  email?: string | null; phone?: string | null; status?: string;
  profiles?: LinkedIdentity[];
};
type UnifiedUser = {
  user_key: string; record_key: string; auth_user_id: string | null;
  name: string; roles: string[]; status: "ATIVO" | "SUSPENSO";
  email?: string | null; phone?: string | null; professional_email?: string | null;
  linked_registry_phone?: string | null; address?: Record<string, string | null>;
  city?: string | null; uf?: string | null; region?: string | null;
  declared_uf?: string | null; localidade_informada?: string | null;
  linked_imports?: LinkedIdentity[]; linked_legacy_accounts?: LinkedIdentity[];
  profiles?: LinkedIdentity[];
  origin?: string; revision?: number; archived?: boolean;
  linked_client?: unknown; linked_account_missing?: boolean;
};
type UnifiedPage = {
  total: number; items: UnifiedUser[]; has_more: boolean;
  next_cursor: UnifiedCursor | null;
};
const LIST_SIZE: PageSize = 30;

type UserDirectoryView = "list" | "table" | "cards";
const DIRECTORY_VIEW_KEY = "eut-admin-users-view-v1";
type DirectoryTableColumns = "all" | "contacts" | "locality" | "essential";
const DIRECTORY_COLUMNS_KEY = "eut-admin-users-columns-v1";

function validTableColumns(value: string | null): value is DirectoryTableColumns {
  return value === "all" || value === "contacts" || value === "locality" || value === "essential";
}
const DIRECTORY_VIEWS: ReadonlyArray<{ key: UserDirectoryView; label: string }> = [
  { key: "table", label: "Tabela compacta" },
  { key: "list", label: "Lista detalhada" },
  { key: "cards", label: "Cards" },
];

function userInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => Array.from(part)[0]?.toLocaleUpperCase("pt-BR") || "").join("") || "?";
}


function validCursor(value: UnifiedCursor | null): value is UnifiedCursor {
  return !!value && typeof value.after_name === "string" && value.after_name.length <= 160 &&
    typeof value.after_key === "string" && value.after_key.trim().length > 0 && value.after_key.length <= 160;
}

function localityLabel(item: UnifiedUser): string | null {
  if (item.city) return [item.city, item.uf].filter(Boolean).join(" / ");
  if (item.localidade_informada?.trim()) return `Localidade informada: ${item.localidade_informada.trim()}`;
  if (item.region) return `Região de referência: ${item.region}`;
  return item.uf || item.declared_uf || null;
}

function UnifiedUsersList({ role, openTarget, returnRevision }: {
  role: UnifiedRole; openTarget: (target: ManagedTarget) => void; returnRevision: number;
}) {
  const [view, setView] = useState<UserDirectoryView>("list");
  const [tableColumns, setTableColumns] = useState<DirectoryTableColumns>("all");
  const showContacts = tableColumns === "all" || tableColumns === "contacts";
  const showLocality = tableColumns === "all" || tableColumns === "locality";
  const tableColumnCount = 3 + Number(showContacts) + Number(showLocality);
  useEffect(() => {
    // Persist only the presentation preference, never search terms or records.
    try {
      const saved = window.localStorage.getItem(DIRECTORY_VIEW_KEY);
      if (saved === "list" || saved === "table" || saved === "cards") setView(saved);
      const columns = window.localStorage.getItem(DIRECTORY_COLUMNS_KEY);
      if (validTableColumns(columns)) setTableColumns(columns);
    } catch { /* storage may be unavailable */ }
  }, []);
  function chooseView(next: UserDirectoryView) {
    setView(next);
    try { window.localStorage.setItem(DIRECTORY_VIEW_KEY, next); } catch { /* optional preference */ }
  }
  function chooseTableColumns(contacts: boolean, locality: boolean) {
    const next: DirectoryTableColumns = contacts
      ? locality ? "all" : "contacts"
      : locality ? "locality" : "essential";
    setTableColumns(next);
    // Presentation only: no identifiers, search terms, contacts or records.
    try { window.localStorage.setItem(DIRECTORY_COLUMNS_KEY, next); } catch { /* optional preference */ }
  }
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [state, setState] = useState<"todos" | "ativo" | "suspenso">("todos");
  const [cursors, setCursors] = useState<Array<UnifiedCursor | null>>([null]);
  const [pageSize, setPageSize] = useState<PageSize>(LIST_SIZE);
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const lastReturnRevision = useRef(returnRevision);
  const [response, setResponse] = useState<UnifiedPage | null>(null);
  const [missingRpc, setMissingRpc] = useState(false);
  const [clientEditor, setClientEditor] = useState<{ recordId: string | null } | null>(null);
  const clientOpener = useRef<HTMLButtonElement | null>(null);
  const listTitle = useRef<HTMLHeadingElement | null>(null);
  const [editingRegistryKey, setEditingRegistryKey] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (missingRpc) return;
    let active = true;
    setLoading(true);
    setResponse(null); // Never expose actions for a stale filtered page.
    setError(false);
    // Reopening after an administrative operation must not reuse a boundary
    // derived from the previous ordering or membership of the directory.
    if (lastReturnRevision.current !== returnRevision) {
      lastReturnRevision.current = returnRevision;
      setEditingRegistryKey(null);
      setSavedMessage(null);
      if (page !== 0 || cursors.length !== 1) {
        setCursors([null]);
        setPage(0);
        return;
      }
    }
    const cursor = cursors[page] ?? null;
    void Promise.resolve(adminDb.rpc("eut_admin_users_unified_360", {
      _search: search, _state: state, _role: role, _limit: pageSize,
      _after_name: cursor?.after_name ?? null, _after_key: cursor?.after_key ?? null,
    })).then(({ data, error: queryError }) => {
      if (!active) return;
      if (queryError?.code === "PGRST202" || queryError?.code === "42883") {
        setMissingRpc(true); // Fallback only when the function is not installed.
        return;
      }
      const pageData = data as unknown as UnifiedPage | null;
      if (queryError || !pageData || typeof pageData !== "object" ||
          !Array.isArray(pageData.items) || !Number.isSafeInteger(pageData.total) ||
          pageData.total < pageData.items.length || pageData.items.length > pageSize ||
          typeof pageData.has_more !== "boolean" ||
          (pageData.has_more && (pageData.items.length !== pageSize || !validCursor(pageData.next_cursor) ||
            cursors.slice(0, page + 1).some((previous) => previous?.after_name === pageData.next_cursor?.after_name &&
              previous?.after_key === pageData.next_cursor?.after_key))) ||
          (!pageData.has_more && pageData.next_cursor !== null) ||
          !pageData.items.every((item: UnifiedUser) =>
            typeof item.user_key === "string" && typeof item.record_key === "string" &&
            typeof item.name === "string" &&
            (item.status === "ATIVO" || item.status === "SUSPENSO") &&
            Array.isArray(item.roles))) {
        setError(true); // Authorization/network errors must not silently downgrade the query.
        return;
      }
      if (page > 0 && pageData.items.length === 0) {
        // Results may have changed after an edit; preserve filters, not an obsolete cursor.
        setCursors([null]); setPage(0);
        return;
      }
      setResponse(pageData);
    }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [role, search, state, page, pageSize, cursors, refresh, missingRpc, returnRevision]);

  if (missingRpc) {
    return <section className="space-y-3" aria-label="Gestão de contas existente">
      <p role="status" className="rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
        A consulta unificada ainda não está instalada. A gestão de contas existente continua disponível.
      </p>
      <AdminAccountsManager initialFilter={role === "todos" ? "todos" : role === "tecnico" ? "tecnicos" : "clientes"}
        lockFilter initialLayout="table" />
    </section>;
  }

  function clearPage() {
    setEditingRegistryKey(null);
    setSavedMessage(null);
    setResponse(null);
    setLoading(true);
  }
  function firstPage() {
    clearPage();
    setCursors([null]);
    setPage(0);
  }
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(draft.trim().slice(0, 80));
    firstPage();
  }
  function changeState(next: "todos" | "ativo" | "suspenso") {
    setState(next);
    firstPage();
  }
  function resetFilters() {
    setDraft("");
    setSearch("");
    setState("todos");
    firstPage();
  }
  function nextPage() {
    if (!response?.has_more || !response.next_cursor) return;
    const next = response.next_cursor;
    clearPage();
    setCursors((current) => [...current.slice(0, page + 1), next]);
    setPage((value) => value + 1);
  }
  const clientAccess = ADMIN_CLIENT_RECORDS_ENABLED && role !== "tecnico" && !loading && !error && response !== null;
  function openClient(recordId: string | null, button: HTMLButtonElement) {
    clientOpener.current = button;
    setClientEditor({ recordId });
  }
  function refreshAfterClient() {
    firstPage(); setRefresh((value) => value + 1);
  }
  const rows = response?.items.map((item) => {
    const clientId = clientAccess ? manualClientId(item) : null;
    const linkedClient = linkedClientRecord(item);
    const editableRegistryKey = item.auth_user_id === null && item.roles.includes("tecnico") &&
      item.user_key === item.record_key && /^registry:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.record_key)
        ? item.record_key : null;
    const portalId = item.record_key.startsWith("portal:") ? item.record_key.slice(7) : "";
    const portalTarget = UUID.test(portalId) && item.auth_user_id && UUID.test(item.auth_user_id) &&
      item.user_key === "account:" + item.auth_user_id && item.roles.includes("tecnico")
      ? { type: "portal" as const, id: portalId.toLowerCase() } : null;
    const legacyTarget = item.user_key === item.record_key ? historicalTarget(item.record_key) : null;
    const canManageAccount = item.auth_user_id && UUID.test(item.auth_user_id) &&
      item.user_key === "account:" + item.auth_user_id;
    const linked = [...(item.linked_imports ?? []), ...(item.linked_legacy_accounts ?? []), ...(item.profiles ?? [])];

    const identity = <div className="min-w-0 flex-1">
      <h4 className="break-words font-bold text-foreground">{item.name}</h4>
      <p className="mt-1 break-all text-xs text-muted-foreground">ID: {item.user_key}</p>
      <p className="mt-1 text-sm text-muted-foreground">{item.roles.join(" · ") || "Tipo não informado"}</p>
    </div>;
    const status = <span className={"inline-block rounded-full border px-3 py-1 text-xs font-bold " +
      (item.status === "SUSPENSO" ? "border-destructive/40 text-destructive" : "border-border text-foreground")}>
      {clientId && item.archived === true ? "ARQUIVADO" : item.status}
    </span>;
    const contactLines = <>
      <p className="min-w-0 break-all">E-mail: {item.email || item.professional_email || "Não informado"}</p>
      <p className="min-w-0 break-all">Telefone: {item.phone || item.linked_registry_phone || "Não informado"}</p>
    </>;
    const locality = localityLabel(item);
    const contacts = <div className={view === "list" ? "mt-3 grid min-w-0 gap-1 text-sm sm:grid-cols-2" : "mt-2 grid min-w-0 gap-1 text-sm"}>
      {contactLines}
      {locality && <p className="min-w-0 break-words">{locality}</p>}
    </div>;

    const details = <>
      {linkedClient && <div className="mt-3 space-y-1 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
        <p className="font-semibold">Ficha manual vinculada · {linkedClient.archived ? "Arquivada" : linkedClient.active ? "Ativa" : "Suspensa"}</p>
        <p className="break-words">{linkedClient.name}{linkedClient.city ? " · " + linkedClient.city.name + "/" + linkedClient.city.uf : ""}</p>
        <p className="break-all text-xs text-muted-foreground">Ficha: {linkedClient.recordId} · Revisão {linkedClient.revision}</p>
        <p className="break-all">WhatsApp da ficha: {linkedClient.phone || "Não informado"}</p>
        <p className="break-all">E-mail da ficha: {linkedClient.email || "Não informado"}</p>
        {linkedClient.accountRestricted && <p className="text-xs text-destructive">Conta vinculada exige revisão.</p>}
        {linkedClient.contactRestricted && <p className="text-xs text-destructive">Contato da ficha restrito.</p>}
      </div>}
      {item.linked_account_missing === true && clientId && <p className="mt-2 text-xs text-destructive">Vínculo histórico: conta não localizada. Revise a ficha sem reassociar automaticamente.</p>}
      {(linked.length > 0 || item.address) && <details className="mt-3 rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-semibold">Outros dados e vínculos desta identidade</summary>
        {item.address && <p className="mt-2 break-words text-xs text-muted-foreground">
          Endereço: {Object.values(item.address).filter(Boolean).join(", ") || "Não informado"}
        </p>}
        {linked.map((entry, index) => <div key={entry.record_key || entry.user_key || String(index)}
          className="mt-2 border-t border-border pt-2 text-xs">
          <p className="break-all font-semibold">{entry.name || entry.record_key || entry.user_key || "Vínculo existente"}</p>
          <p className="break-all">{entry.role || entry.status || "Cadastro vinculado"}</p>
          {entry.email && <p className="break-all">E-mail: {entry.email}</p>}
          {entry.phone && <p className="break-all">Telefone: {entry.phone}</p>}
          {historicalTarget(entry.record_key) && <button type="button"
            onClick={() => { const target = historicalTarget(entry.record_key); if (target) openTarget(target); }}
            className="mt-2 min-h-10 rounded-lg border border-input px-2 font-semibold">Abrir ficha histórica vinculada</button>}
          {entry.profiles?.map((profile, profileIndex) => {
            const target = historicalTarget(profile.record_key);
            return <div key={profile.record_key || String(profileIndex)} className="mt-1 break-all">
              {profile.record_key || "Perfil"} · {profile.name || "Sem nome"}
              {profile.phone ? ` · ${profile.phone}` : ""}{profile.email ? ` · ${profile.email}` : ""}
              {target && <button type="button" onClick={() => openTarget(target)}
                className="ml-2 min-h-10 rounded-lg border border-input px-2 font-semibold">Abrir ficha histórica vinculada</button>}
            </div>;
          })}
        </div>)}
      </details>}
    </>;
    const actions = <>
      <div className="mt-3 flex flex-wrap gap-2">
        {clientId && <button type="button" onClick={(event) => openClient(clientId, event.currentTarget)}
          className="min-h-11 rounded-lg border border-primary/40 bg-primary/10 px-3 text-sm font-semibold text-primary">
          Editar ficha de cliente
        </button>}
        {canManageAccount &&
          <button type="button" onClick={() => openTarget({ type: "account", id: item.auth_user_id! })}
            className="min-h-11 rounded-lg border border-primary/40 bg-primary/10 px-3 text-sm font-semibold text-primary">
            Gerenciar conta
          </button>}
        {editableRegistryKey && <button type="button"
          aria-expanded={editingRegistryKey === editableRegistryKey}
          onClick={() => setEditingRegistryKey((current) =>
            current === editableRegistryKey ? null : editableRegistryKey)}
          className="min-h-11 rounded-lg border border-primary/40 px-3 text-sm font-semibold text-primary">
          {editingRegistryKey === editableRegistryKey ? "Fechar edição" : "Editar ficha"}
        </button>}
        {portalTarget && <button type="button" onClick={() => openTarget(portalTarget)}
          className="min-h-11 rounded-lg border border-input px-3 text-sm font-semibold hover:bg-accent">Gerenciar ficha técnica</button>}
        {legacyTarget && <button type="button" onClick={() => openTarget(legacyTarget)}
          className="min-h-11 rounded-lg border border-input px-3 text-sm font-semibold hover:bg-accent">Gerenciar ficha histórica</button>}
      </div>
      {item.record_key.startsWith("imported:") && !item.auth_user_id &&
        <p className="mt-2 text-xs text-muted-foreground">
          Este cadastro importado ainda não possui vínculo com um editor específico. A consulta é somente leitura.
        </p>}
    </>;
    const inlineEditor = editableRegistryKey && editingRegistryKey === editableRegistryKey &&
        <Suspense fallback={<p role="status" className="mt-2 text-sm">Abrindo editor auditado…</p>}>
          <AdminRegistryRecordInlineEditor key={editableRegistryKey}
            recordKey={editableRegistryKey} name={item.name}
            onCancel={() => setEditingRegistryKey(null)}
            onSaved={(message) => {
              firstPage();
              setSavedMessage(message);
              setRefresh((value) => value + 1);
            }} />
        </Suspense>;
    if (view === "table") return <Fragment key={item.user_key}><tr className="align-top">
      <th scope="row" className="min-w-0 p-3 text-left font-normal">{identity}</th>
      {showContacts && <td className="min-w-0 p-3"><div className="grid gap-1">{contactLines}</div></td>}
      {showLocality && <td className="min-w-0 break-words p-3">{locality || "Não informada"}</td>}
      <td className="p-3">{status}</td>
      <td className="min-w-0 p-3">{actions}{details}</td>
    </tr>
      {inlineEditor && <tr><td colSpan={tableColumnCount} className="p-3">{inlineEditor}</td></tr>}
    </Fragment>;
    return <li key={item.user_key} className="min-w-0 rounded-xl border border-border bg-card p-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        {view === "cards" && <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{userInitials(item.name)}</span>}
        {identity}
        {status}
      </div>
      {contacts}
      {details}
      {actions}
      {inlineEditor}
    </li>;
  });
  return <section aria-label="Consulta unificada de usuários" className="min-w-0 space-y-4">
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
      <h3 ref={listTitle} tabIndex={-1} className="text-base font-bold text-foreground">Usuários e cadastros unificados</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Consulte usuários e importados pela mesma busca. As edições utilizam os módulos administrativos existentes.
      </p>
      {clientAccess && <button type="button" onClick={(event) => openClient(null, event.currentTarget)}
        className="mt-3 min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">
        Adicionar cliente
      </button>}
    </div>
    <form onSubmit={submitSearch} className="flex min-w-0 flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 basis-52 gap-1 text-sm font-semibold">
        Buscar usuário, ID, contato ou município
        <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={80}
          className="min-h-11 min-w-0 w-full rounded-lg border border-input bg-background px-3 text-foreground"
          placeholder="Nome, ID, telefone, e-mail ou cidade" />
      </label>
      <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">
        Buscar
      </button>
      <label className="grid min-w-0 gap-1 text-sm font-semibold">
        Situação
        <select value={state} onChange={(event) => changeState(event.target.value as typeof state)}
          className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground">
          <option value="todos">Todos</option>
          <option value="ativo">Ativos</option>
          <option value="suspenso">Suspensos</option>
        </select>
      </label>
      <PageSizeSelect value={pageSize} onChange={(value) => { setPageSize(value); firstPage(); }} />
      {(draft || search || state !== "todos") && <button type="button" onClick={resetFilters}
        className="min-h-11 rounded-lg border border-input px-3 text-sm font-semibold">Limpar filtros</button>}
    </form>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      <p>Ordenação: nome A–Z (lista completa)</p>
      {search && <p className="min-w-0 break-all">Busca aplicada: <strong>{search}</strong></p>}
      <button type="button" disabled={loading} onClick={() => { firstPage(); setRefresh((value) => value + 1); }}
        className="min-h-11 rounded-lg border border-input px-3 text-sm font-semibold disabled:opacity-40">Atualizar lista</button>
    </div>
    <div role="group" aria-label="Modo de visualização" className="flex flex-wrap gap-2">
      {DIRECTORY_VIEWS.map((option) => <button key={option.key} type="button"
        aria-pressed={view === option.key} disabled={editingRegistryKey !== null || clientEditor !== null}
        onClick={() => chooseView(option.key)}
        className={"min-h-11 rounded-lg border px-3 text-sm font-semibold disabled:opacity-50 " +
          (view === option.key ? "border-primary bg-primary/10 text-primary" : "border-input hover:bg-accent")}>
        {option.label}
      </button>)}
    </div>
    {view === "table" && <fieldset disabled={editingRegistryKey !== null || clientEditor !== null}
      className="min-w-0 rounded-lg border border-border px-3 pb-2 disabled:opacity-50">
      <legend className="px-1 text-sm font-semibold">Colunas da tabela</legend>
      <div className="flex flex-wrap items-center gap-x-4">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={showContacts}
            onChange={(event) => chooseTableColumns(event.target.checked, showLocality)}
            className="h-5 w-5 accent-primary" />
          Contatos
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={showLocality}
            onChange={(event) => chooseTableColumns(showContacts, event.target.checked)}
            className="h-5 w-5 accent-primary" />
          Região
        </label>
      </div>
      <p className="text-xs text-muted-foreground">Usuário, situação e gestão permanecem visíveis. A preferência é apenas visual.</p>
    </fieldset>}
    {editingRegistryKey !== null && <p className="text-xs text-muted-foreground">Feche ou salve a edição antes de mudar a visualização.</p>}
    {savedMessage && <p role="status" className="rounded-lg border border-border p-3 text-sm">{savedMessage}</p>}
    <p role="status" className="text-sm text-muted-foreground">
      {loading ? "Consultando usuários…" : error ? "Consulta unificada indisponível." :
        response ? `${response.total.toLocaleString("pt-BR")} usuário(s) · página ${page + 1} de ${Math.max(page + 1, Math.ceil(response.total / pageSize))} · ${response.items.length} exibido(s)` :
        "Nenhuma página disponível."}
    </p>
    {error && <div role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm">
      Não foi possível confirmar a consulta administrativa. A sessão e as permissões permanecem protegidas.
      <button type="button" onClick={() => { firstPage(); setRefresh((value) => value + 1); }}
        className="ml-3 min-h-10 rounded-lg border border-input px-3 font-semibold">Tentar novamente</button>
    </div>}
    {!error && !loading && response?.items.length === 0 &&
      <p className="rounded-lg border border-border p-4 text-sm">Nenhum usuário encontrado neste filtro.</p>}
    {view === "table" ? <div role="region" aria-label="Tabela de usuários, rolagem horizontal" tabIndex={0}
      className="min-w-0 overflow-x-auto rounded-xl border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table aria-label="Usuários unificados" className={"w-full table-fixed text-sm " +
        (tableColumnCount === 5 ? "min-w-[52rem]" : tableColumnCount === 4 ? "min-w-[42rem]" : "min-w-[32rem]")}>
        <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="p-3">Usuário</th>
            {showContacts && <th scope="col" className="p-3">Contatos</th>}
            {showLocality && <th scope="col" className="p-3">Região</th>}
            <th scope="col" className="w-28 p-3">Situação</th>
            <th scope="col" className="p-3">Gestão</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{rows}</tbody>
      </table>
    </div> : <ul aria-label={view === "cards" ? "Cards de usuários" : "Lista detalhada de usuários"}
      className={view === "cards" ? "grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3" : "grid min-w-0 gap-3"}>{rows}</ul>}
    <nav aria-label="Paginação de usuários" className="flex flex-wrap gap-2">
      <button type="button" disabled={loading || page === 0} onClick={firstPage}
        className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold disabled:opacity-40">Primeira</button>
      <button type="button" disabled={loading || page === 0}
        onClick={() => { clearPage(); setPage((value) => Math.max(0, value - 1)); }}
        className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold disabled:opacity-40">
        Anterior
      </button>
      <button type="button" disabled={loading || !response?.has_more || !response.next_cursor}
        onClick={nextPage} className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold disabled:opacity-40">
        Próxima
      </button>
    </nav>
    {clientEditor && <AdminClientRecordDialog key={clientEditor.recordId ?? "new"}
      recordId={clientEditor.recordId} onClose={() => setClientEditor(null)}
      onRefresh={refreshAfterClient} restoreFocus={() => {
        const button = clientOpener.current;
        if (button?.isConnected) button.focus();
        else listTitle.current?.focus();
      }} />}
  </section>;
}

const ManualTechnicianRecordEditor = lazy(() => import("@/components/admin-technician-record-editor")
  .then((module) => ({ default: module.AdminTechnicianRecordEditor })));
const ClientMemberInvites = lazy(() => import("@/components/admin-member-invites")
  .then((module) => ({ default: module.AdminMemberInvites })));

/** Reuse the registry editor; check its existing read contract before enabling writes. */
function ManualTechnicianCreation({ sourceId, onSaved, onCancel }: {
  sourceId: string; onSaved: (message: string) => void; onCancel: () => void;
}) {
  const [availability, setAvailability] = useState<"loading" | "available" | "unavailable">("loading");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    setAvailability("loading");
    void Promise.resolve(adminDb.rpc("eut_admin_technician_registry_list", {
      _search: "", _limit: 1, _offset: 0,
    })).then(({ data, error }) => {
      if (current) setAvailability(!error && Array.isArray(data) ? "available" : "unavailable");
    }).catch(() => { if (current) setAvailability("unavailable"); });
    return () => { current = false; };
  }, [revision]);
  if (availability === "loading") return <p role="status">Conferindo acesso ao cadastro técnico…</p>;
  if (availability === "unavailable") return <div className="space-y-3">
    <p role="alert" className="text-sm text-destructive">Não foi possível confirmar o acesso ao cadastro técnico. Nenhuma gravação foi liberada.</p>
    <button type="button" onClick={() => setRevision((value) => value + 1)}
      className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold">Tentar novamente</button>
  </div>;
  return <ManualTechnicianRecordEditor key={sourceId} sourceId={sourceId} available inDialog
    onSaved={onSaved} onCancel={onCancel} />;
}

export function AdminUsersHub({ adminOwnerId }: { adminOwnerId: string }) {
  const [tab, setTab] = useState<UserTab>("todos");
  const [managedTarget, setManagedTarget] = useState<ManagedTarget | null>(null);
  const [returnRevision, setReturnRevision] = useState(0);
  const [creationTarget, setCreationTarget] = useState<CreationTarget | null>(null);
  const [creationNotice, setCreationNotice] = useState<string | null>(null);
  const creationTrigger = useRef<string | null>(null);
  function openCreation(type: CreationTarget["type"]) {
    setCreationNotice(null);
    creationTrigger.current = type === "technician" ? "eut-add-technician" : "eut-invite-client";
    if (type === "technician") {
      // One provenance key per form, stable across validation failures or retries.
      const groups = window.crypto.randomUUID().replace(/-/g, "").match(/.{1,4}/g) ?? [];
      setCreationTarget({ type, sourceId: `manual:${groups.join("-")}` });
    } else setCreationTarget({ type });
  }
  function closeCreation() {
    if (creationTarget?.type === "technician") setReturnRevision((value) => value + 1);
    setCreationTarget(null);
  }
  function finishTechnicianCreation(sourceId: string, message: string) {
    setCreationNotice(message);
    setCreationTarget((current) => current?.type === "technician" && current.sourceId === sourceId ? null : current);
    setReturnRevision((value) => value + 1);
  }
  function closeManagement() {
    setManagedTarget(null);
    setReturnRevision((value) => value + 1);
  }
  useEffect(() => {
    const syncTabFromUrl = () => {
      setManagedTarget(null);
      setCreationTarget(null);
      setTab(validUserTab(new URLSearchParams(window.location.search).get("perfil")));
    };
    syncTabFromUrl();
    window.addEventListener("popstate", syncTabFromUrl);
    return () => window.removeEventListener("popstate", syncTabFromUrl);
  }, []);
  function selectTab(next: UserTab) {
    setManagedTarget(null);
    setCreationTarget(null);
    setCreationNotice(null);
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "todos") url.searchParams.delete("perfil");
    else url.searchParams.set("perfil", next);
    url.searchParams.delete("registro");
    window.history.replaceState(window.history.state, "", url);
  }
  function openManagedAccount(id: string) {
    if (UUID.test(id)) setManagedTarget({ type: "account", id: id.toLowerCase() });
  }
  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, current: UserTab) {
    const index = USER_TABS.findIndex((item) => item.key === current);
    const nextIndex = event.key === "ArrowRight" ? (index + 1) % USER_TABS.length
      : event.key === "ArrowLeft" ? (index - 1 + USER_TABS.length) % USER_TABS.length
      : event.key === "Home" ? 0
      : event.key === "End" ? USER_TABS.length - 1 : null;
    if (nextIndex === null) return;
    const next = USER_TABS[nextIndex]?.key;
    if (!next) return;
    event.preventDefault();
    selectTab(next);
    document.getElementById(`eut-user-tab-${next}`)?.focus();
  }

  return <section aria-labelledby="admin-usuarios-title" className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id="admin-usuarios-title" className="flex items-center gap-2 text-xl font-extrabold">
          <UsersRound className="h-6 w-6" aria-hidden="true" /> Usuários
        </h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">Pessoas, papéis e segurança em uma central compacta. Consulte os detalhes profissionais nos módulos especializados.</p>
      </div>
      <Link to="/admin/$secao" params={{ secao: "tecnicos" }}
        className="inline-flex min-h-11 items-center rounded-lg border border-input px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Gerenciar fichas técnicas
      </Link>
    </header>
    {(tab === "todos" || tab === "tecnicos" || tab === "clientes") && <div role="group" aria-label="Novo cadastro" className="flex flex-wrap gap-2">
      {(tab === "todos" || tab === "tecnicos") && <button id="eut-add-technician" type="button" aria-haspopup="dialog"
        onClick={() => openCreation("technician")}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">
        <UserPlus className="h-4 w-4" aria-hidden="true" /> Adicionar técnico
      </button>}
      {(tab === "todos" || tab === "clientes") && <button id="eut-invite-client" type="button" aria-haspopup="dialog"
        onClick={() => openCreation("client")}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-input bg-background px-4 text-sm font-semibold hover:bg-accent">
        <MailPlus className="h-4 w-4" aria-hidden="true" /> Convidar cliente
      </button>}
    </div>}
    {creationNotice && <p role="status" className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-foreground">{creationNotice}</p>}
    <div role="tablist" aria-label="Perfis dos usuários" className="flex flex-wrap gap-2">
      {USER_TABS.map((item) => <button key={item.key} id={`eut-user-tab-${item.key}`} role="tab" type="button"
        aria-selected={tab === item.key} aria-controls="eut-users-panel"
        tabIndex={tab === item.key ? 0 : -1}
        onClick={() => selectTab(item.key)}
        onKeyDown={(event) => onTabKeyDown(event, item.key)}
        className={"min-h-11 rounded-lg border px-4 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
          (tab === item.key ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-accent")}>
        {item.label}</button>)}
    </div>
    <div id="eut-users-panel" role="tabpanel" aria-labelledby={`eut-user-tab-${tab}`} className="min-w-0">
      {tab === "todos" && <UnifiedUsersList key="todos" role="todos" openTarget={setManagedTarget} returnRevision={returnRevision} />}
      {tab === "admins" && <AdminUsersList openAccount={openManagedAccount} returnRevision={returnRevision} />}
      {tab === "clientes" && <UnifiedUsersList key="clientes" role="cliente" openTarget={setManagedTarget} returnRevision={returnRevision} />}
      {tab === "tecnicos" && <UnifiedUsersList key="tecnicos" role="tecnico" openTarget={setManagedTarget} returnRevision={returnRevision} />}
    </div>
    <Dialog open={creationTarget !== null} onOpenChange={(open) => { if (!open) closeCreation(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-3xl overflow-y-auto p-4 sm:p-6"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (document.getElementById(creationTrigger.current ?? "") ?? document.getElementById(`eut-user-tab-${tab}`))?.focus();
        }}>
        <DialogTitle>{creationTarget?.type === "technician" ? "Novo técnico" : "Convidar cliente"}</DialogTitle>
        <DialogDescription>{creationTarget?.type === "technician"
          ? "Cadastro administrativo direto. Não cria conta de login nem publica contatos privados."
          : "A conta do cliente só é criada e vinculada após confirmação pelo próprio titular. O convite não envia e-mail automaticamente."}</DialogDescription>
        <Suspense fallback={<p role="status">Abrindo módulo administrativo…</p>}>
          {creationTarget?.type === "technician" && <ManualTechnicianCreation key={creationTarget.sourceId}
            sourceId={creationTarget.sourceId}
            onSaved={(message) => finishTechnicianCreation(creationTarget.sourceId, message)} onCancel={closeCreation} />}
          {creationTarget?.type === "client" && <ClientMemberInvites initialRole="cliente" lockRole />}
        </Suspense>
        <button type="button" onClick={closeCreation}
          className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold">Voltar ao diretório de usuários</button>
      </DialogContent>
    </Dialog>
    <Dialog open={managedTarget !== null} onOpenChange={(open) => { if (!open) closeManagement(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-4xl overflow-y-auto p-4 sm:p-6"
        onCloseAutoFocus={(event) => { event.preventDefault(); document.getElementById(`eut-user-tab-${tab}`)?.focus(); }}>
        <DialogTitle>Gerenciar cadastro selecionado</DialogTitle>
        <DialogDescription>Consulta individual por identificador; ao fechar você retorna à mesma aba e aos filtros atuais.</DialogDescription>
        <Suspense fallback={<p role="status">Abrindo módulo administrativo…</p>}>
          {managedTarget?.type === "account" &&
            <AdminAccountsManager key={managedTarget.id} exactAccountId={managedTarget.id} onUpdated={() => setReturnRevision((value) => value + 1)} initialFilter="todos" lockFilter initialLayout="table" />}
          {managedTarget?.type === "portal" &&
            <AdminTechnicianManager key={managedTarget.id} adminOwnerId={adminOwnerId} selectedTechnicianId={managedTarget.id} onUpdated={() => setReturnRevision((value) => value + 1)} />}
          {managedTarget?.type === "legacy" &&
            <LegacyReviewQueue key={managedTarget.kind + managedTarget.id} exactRecord={managedTarget} onUpdated={() => setReturnRevision((value) => value + 1)}
              onlyTechnicians={managedTarget.kind === "candidate"} onlyClients={managedTarget.kind === "employer"} />}
        </Suspense>
        <button type="button" onClick={closeManagement} className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold">Voltar ao diretório de usuários</button>
      </DialogContent>
    </Dialog>
    <details className="rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-bold">Ferramentas administrativas complementares</summary>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Os recursos anteriores continuam disponíveis enquanto suas operações são reunidas nesta central.
        Nenhum cadastro é duplicado ou separado por procedência.
      </p>
      <nav aria-label="Acessos às ferramentas de usuários existentes" className="mt-3 grid gap-2 sm:grid-cols-2">
        {USER_MANAGEMENT_TOOLS.map((item) => (
          <Link key={item.section} to="/admin/$secao" params={{ secao: item.section }}
            className="flex min-h-11 items-center rounded-lg border border-input px-3 py-2 text-sm font-semibold text-foreground hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {item.label}
          </Link>
        ))}
      </nav>
    </details>
  </section>;
}
