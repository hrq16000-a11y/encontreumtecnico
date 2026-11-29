import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { TechnicianAvatar } from "@/components/technician-avatar";
import { AdminTechnicianComprehensiveDraft } from "@/components/admin-technician-comprehensive-draft";
import { TechnicianOperationsEditor } from "@/components/technician-operations-editor";
import { publicTextProblem } from "@/lib/public-profile-text";
import { clearAdminPublicDraft, readAdminPublicDraft, saveAdminPublicDraft, type AdminPublicFields } from "@/lib/admin-public-profile-draft";
import { useActiveCategories } from "@/hooks/use-active-categories";
import { BRAZIL_STATES } from "@/lib/service-taxonomy";
import { adminPageRange, cleanAdminSearch } from "@/lib/admin-technician-pagination";
import type { PreparedEdit } from "@/lib/admin-technician-crud-intent";
import { adminTechnicianChangePayload } from "@/lib/admin-technician-rpc-payload";
import { confirmedServiceModalityDeclaration } from "@/lib/service-modality-contract";
import { confirmedAdminTechnicianAction } from "@/lib/admin-technician-action-confirmation";
import { Check, Pencil, RotateCcw, ShieldAlert, UserRoundX, X } from "lucide-react";

type Technician = Pick<Tables<"technicians">,
  "id" | "status" | "display_name" | "bio" | "region" | "city" | "state_uf" |
  "specialties" | "avatar_path" | "created_at" | "updated_at" | "neighborhood" |
  "coverage_city_ids" | "service_slugs" | "service_radius_km" | "service_modalities">;
type Status = Technician["status"];
type Action = "editar" | "aprovar" | "suspender" | "reativar" | "rejeitar" | "revisar";
const db = supabase as unknown as SupabaseClient;
const TABS: { key: Status; label: string }[] = [
  { key: "pendente", label: "Pendentes" }, { key: "aprovado", label: "Aprovados" },
  { key: "suspenso", label: "Suspensos" }, { key: "rejeitado", label: "Rejeitados" },
];
const actionLabels: Record<Action, string> = {
  editar: "Editar dados", aprovar: "Aprovar perfil", suspender: "Suspender perfil",
  reativar: "Reativar perfil", rejeitar: "Rejeitar perfil", revisar: "Enviar para revisão",
};

export function AdminTechnicianManager({
  adminOwnerId,
  selectedTechnicianId,
  onUpdated,
}: {
  adminOwnerId: string;
  /** Opens the actual record from the unified directory, irrespective of moderation status. */
  selectedTechnicianId?: string;
  /** Refresh the unified directory only after the server confirms a write. */
  onUpdated?: () => void;
}) {
  const [status, setStatus] = useState<Status>("aprovado");
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [uf, setUf] = useState("");
  const [city, setCity] = useState("");
  const [draftCity, setDraftCity] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [draftNeighborhood, setDraftNeighborhood] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "name">("newest");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Technician[] | null>(null);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<Status, number | null>>({
    pendente: null, aprovado: null, suspenso: null, rejeitado: null,
  });
  const [loadingRows, setLoadingRows] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const { categories } = useActiveCategories();
  // Free-text filters are applied together after typing settles. Every page
  // remains queried on the server with the existing RLS and pagination.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setPage(0);
      setSearch(draftSearch.trim());
      setCity(draftCity.trim());
      setNeighborhood(draftNeighborhood.trim());
    }, 300);
    return () => window.clearTimeout(id);
  }, [draftSearch, draftCity, draftNeighborhood]);

  const hasActiveFilters = Boolean(draftSearch || draftCity || draftNeighborhood || uf || category || sort !== "newest");

  function clearFilters() {
    setDraftSearch("");
    setDraftCity("");
    setDraftNeighborhood("");
    setSearch("");
    setCity("");
    setNeighborhood("");
    setUf("");
    setCategory("");
    setSort("newest");
    setPage(0);
  }

  useEffect(() => {
    let active = true;
    setRows(null);
    setReadError(null);
    setLoadingRows(true);
    void (async () => {
      const [from, to] = selectedTechnicianId ? [0, 0] : adminPageRange(page);
      let query = supabase.from("technicians")
        .select("id,status,display_name,bio,region,city,state_uf,specialties,avatar_path,created_at,updated_at,neighborhood,coverage_city_ids,service_slugs,service_radius_km,service_modalities", { count: "exact" });
      if (selectedTechnicianId) {
        // A selected technician is independent from status tabs and stale search filters.
        // The database RLS still decides whether the signed-in admin may read this id.
        query = query.eq("id", selectedTechnicianId);
      } else {
        query = query.eq("status", status);
        const term = cleanAdminSearch(search);
        if (term) query = query.ilike("display_name", `%${term}%`);
        const municipality = cleanAdminSearch(city);
        if (municipality) query = query.ilike("city", `%${municipality}%`);
        if (uf) query = query.eq("state_uf", uf);
        const district = cleanAdminSearch(neighborhood);
        if (district) query = query.ilike("neighborhood", `%${district}%`);
        if (category) query = query.contains("specialties", [category]);
      }
      const ordered = query.order(sort === "name" ? "display_name" : "created_at",
        { ascending: sort === "name" || sort === "oldest" })
        .order("id", { ascending: true }).range(from, to);
      const { data, count, error } = await ordered;
      if (!active) return;
      if (error) {
        setRows(null);
        setReadError("Não foi possível carregar esta página de técnicos. Verifique a sessão administrativa.");
      } else {
        const records = (data ?? []) as Technician[];
        const exact = selectedTechnicianId ? records.filter((record) => record.id === selectedTechnicianId) : records;
        setRows(selectedTechnicianId && exact.length !== 1 ? [] : exact);
        setTotal(selectedTechnicianId ? (exact.length === 1 ? 1 : 0) : count ?? 0);
      }
      setLoadingRows(false);
    })().catch(() => {
      if (active) {
        setRows(null);
        setLoadingRows(false);
        setReadError("Falha de conexão na busca administrativa. Tente novamente.");
      }
    });
    return () => { active = false; };
  }, [selectedTechnicianId, status, search, city, neighborhood, uf, category, sort, page, reload]);

  useEffect(() => {
    if (selectedTechnicianId) return;
    let active = true;
    void Promise.all(TABS.map(async (tab) => {
      const { count, error } = await supabase.from("technicians")
        .select("id", { count: "exact", head: true }).eq("status", tab.key);
      return { status: tab.key, count: error ? null : count };
    })).then((values) => {
      if (!active) return;
      setCounts(Object.fromEntries(values.map((item) => [item.status, item.count])) as Record<Status, number | null>);
    }).catch(() => {
      if (active) setCounts({ pendente: null, aprovado: null, suspenso: null, rejeitado: null });
    });
    return () => { active = false; };
  }, [reload, selectedTechnicianId]);

  const [target, setTarget] = useState<{ technician: Technician; action: Action } | null>(null);
  const [advanced, setAdvanced] = useState<Technician | null>(null);
  const [operating, setOperating] = useState<Technician | null>(null);
  const [draft, setDraft] = useState({ display_name: "", bio: "", region: "" });
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTarget(null);
    setAdvanced(null);
    setOperating(null);
    setFeedback(null);
    setPage(0);
  }, [selectedTechnicianId]);

  useEffect(() => {
    if (target || advanced || operating) editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [target, advanced, operating]);

  function publicBaseline(technician: Technician): AdminPublicFields {
    return { display_name: technician.display_name, bio: technician.bio ?? "", region: technician.region ?? "" };
  }

  function choose(technician: Technician, action: Action) {
    if (loadingRows || (selectedTechnicianId && technician.id !== selectedTechnicianId)) return;
    setAdvanced(null);
    setOperating(null);
    const baseline = publicBaseline(technician);
    const recovered = action === "editar"
      ? readAdminPublicDraft(adminOwnerId, technician.id, baseline) : null;
    setTarget({ technician, action });
    setDraft(recovered ?? baseline);
    // Reasons for moderation are deliberately never stored or restored.
    setReason("");
    setFeedback(recovered ? "Rascunho público recuperado nesta aba. Informe novamente o motivo obrigatório antes de salvar." : null);
  }

  function updatePublicDraft(next: AdminPublicFields) {
    if (target?.action === "editar") {
      const baseline = publicBaseline(target.technician);
      if (!saveAdminPublicDraft(adminOwnerId, target.technician.id, baseline, next)) {
        clearAdminPublicDraft(adminOwnerId, target.technician.id);
      }
    }
    setDraft(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!target || busy || loadingRows || (selectedTechnicianId && target.technician.id !== selectedTechnicianId)) return;
    if (reason.trim().length < 8 || reason.length > 400) {
      setFeedback("Informe o motivo da alteração (8 a 400 caracteres).");
      return;
    }
    if (target.action === "editar") {
      const textError = publicTextProblem(draft.bio, "bio")
        || publicTextProblem(draft.display_name, "identity")
        || publicTextProblem(draft.region, "identity");
      if (textError) { setFeedback(textError); return; }
    }
    if (target.action !== "editar" &&
        !window.confirm(`Confirmar: ${actionLabels[target.action].toLowerCase()} — ${target.technician.display_name}? A ação será registrada no histórico.`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { data, error } = await db.rpc("eut_admin_technician_action", {
        p_id: target.technician.id, p_action: target.action,
        p_value: target.action === "editar" ? draft : {},
        p_reason: reason.trim(),
      });
      if (error) throw error;
      if (!confirmedAdminTechnicianAction(
        data, target.technician.id, target.action, target.technician.status,
        target.action === "editar" ? draft.display_name : target.technician.display_name,
      )) {
        // A divergent response may follow a committed write. Refresh first;
        // never claim success or automatically retry an audited mutation.
        setReload((value) => value + 1);
        onUpdated?.();
        setTarget(null);
        setFeedback("A resposta do banco não confirmou o estado solicitado. " +
          "Atualize e confira a ficha antes de tentar novamente; nenhuma ação será repetida automaticamente.");
        return;
      }
      if (target.action === "editar") clearAdminPublicDraft(adminOwnerId, target.technician.id);
      setReload((value) => value + 1);
      onUpdated?.();
      setTarget(null);
      setFeedback(`Alteração confirmada no banco: ${data.name} · ${data.status}. Auditoria registrada.`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      setFeedback("Não foi possível aplicar a alteração. " + detail.slice(0, 230));
    } finally {
      setBusy(false);
    }
  }

  async function saveAdvanced(edit: PreparedEdit): Promise<void> {
    // Only a selected, currently loaded record can be edited. The RPC additionally
    // checks verified admin, archived accounts, blocked phones, data and revision.
    if (!advanced || advanced.id !== edit.technicianId) throw new Error("revisao");
    const { data, error } = await db.rpc("eut_admin_technician_change", {
      _technician_id: edit.technicianId,
      _expected_updated_at: edit.expectedUpdatedAt,
      _payload: adminTechnicianChangePayload(edit),
      _reason: edit.reason,
    });
    if (error) {
      // Never show raw database errors containing private contact data.
      throw new Error(error.code === "40001" ? "conflito" : "revisao");
    }
    if (data?.ok !== true || data?.technician_id !== edit.technicianId || !data?.updated_at) {
      throw new Error("resposta");
    }
    if (edit.changes.serviceModalities !== undefined) {
      try {
        const { data: persisted, error: readError } = await db.from("technicians")
          .select("id,updated_at,service_modalities").eq("id", edit.technicianId).maybeSingle();
        if (readError || persisted?.id !== edit.technicianId || persisted.updated_at !== data.updated_at ||
            !confirmedServiceModalityDeclaration(persisted.service_modalities, edit.changes.serviceModalities))
          throw new Error("resposta");
      } catch {
        setReload(value => value + 1); onUpdated?.();
        throw new Error("resposta");
      }
    }
    setAdvanced(null);
    setReload((value) => value + 1);
    onUpdated?.();
    setFeedback("Alterações de cidade, categorias, serviços, modalidades e contato confirmadas no banco com auditoria.");
  }
  const filtered = rows ?? [];
  const pages = Math.max(1, Math.ceil(total / 25));
  return <section aria-label="Gestão administrativa de técnicos">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold text-foreground">{selectedTechnicianId ? "Gerenciar técnico" : "Técnicos cadastrados"}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Edite os dados disponíveis ou altere a situação com motivo obrigatório.
          O banco registra as alterações e preserva bloqueios de contatos privados.
        </p>
      </div>
      <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">
        Operações auditadas
      </span>
    </div>
    {!selectedTechnicianId && <>
    <label className="mt-5 block text-sm font-semibold text-foreground" htmlFor="admin-busca-tecnicos">Buscar técnico</label>
    <input id="admin-busca-tecnicos" value={draftSearch} onChange={(e) => setDraftSearch(e.target.value)} maxLength={80}
      placeholder="Buscar por nome profissional"
      className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-4 text-foreground" />
    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <label className="grid gap-1 text-xs font-semibold text-foreground">Estado
        <select value={uf} onChange={(e) => { setUf(e.target.value); setPage(0); }}
          className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm">
          <option value="">Todos os estados</option>
          {BRAZIL_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-semibold text-foreground">Município
        <input value={draftCity} maxLength={80} onChange={(e) => setDraftCity(e.target.value)}
          placeholder="Ex.: Curitiba" className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm" />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-foreground">Bairro
        <input value={draftNeighborhood} maxLength={80}
          onChange={(e) => setDraftNeighborhood(e.target.value)}
          placeholder="Ex.: Centro" className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm" />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-foreground">Especialidade
        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(0); }}
          className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm">
          <option value="">Todas as categorias</option>
          {categories.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.label}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs font-semibold text-foreground">Ordenação
        <select value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); setPage(0); }}
          className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm">
          <option value="newest">Mais recentes</option>
          <option value="oldest">Mais antigos</option>
          <option value="name">Nome A–Z</option>
        </select>
      </label>
    </div>
    {hasActiveFilters && <div className="mt-3 flex justify-end">
      <button type="button" onClick={clearFilters}
        className="min-h-11 rounded-lg border border-input px-4 text-sm font-semibold text-foreground hover:bg-accent">
        Limpar busca e filtros
      </button>
    </div>}
    <div role="tablist" aria-label="Status dos técnicos" className="mt-4 flex gap-2 overflow-x-auto pb-2">
      {TABS.map((tab) => <button key={tab.key} type="button" role="tab"
        aria-selected={status === tab.key} onClick={() => { setStatus(tab.key); setPage(0); setTarget(null); setAdvanced(null); setOperating(null); }}
        className={"min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold " +
          (status === tab.key ? "border-primary bg-primary text-primary-foreground" : "border-input text-foreground hover:bg-accent")}>
        {tab.label} ({counts[tab.key] ?? "…"})
      </button>)}
    </div>
    </>}
    <div ref={editorRef} className="scroll-mt-24">
    {feedback && <p role="status" className="mt-3 rounded-xl border border-border bg-muted/60 p-4 text-sm text-foreground">{feedback}</p>}
    {target && <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-4 rounded-2xl border-2 border-primary/30 bg-card p-5 shadow-sm" aria-label="Confirmar ação administrativa">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-foreground">{actionLabels[target.action]}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{target.technician.display_name} · {target.technician.city}</p>
        </div>
        <button type="button" onClick={() => {
          if (target.action === "editar") clearAdminPublicDraft(adminOwnerId, target.technician.id);
          setTarget(null);
        }} aria-label="Cancelar edição"
          className="rounded-lg border border-input p-2 text-foreground"><X className="h-5 w-5" /></button>
      </div>
      {target.action === "editar" && <div className="grid gap-3">
        <label className="text-sm font-medium text-foreground">Nome profissional
          <input value={draft.display_name} required minLength={3} maxLength={80}
            onChange={(e) => updatePublicDraft({ ...draft, display_name: e.target.value })}
            className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-3 text-foreground" />
        </label>
        <label className="text-sm font-medium text-foreground">Região declarada
          <input value={draft.region} maxLength={100}
            onChange={(e) => updatePublicDraft({ ...draft, region: e.target.value })}
            className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-3 text-foreground" />
        </label>
        <label className="text-sm font-medium text-foreground">Apresentação profissional
          <textarea rows={3} value={draft.bio} maxLength={1500}
            aria-invalid={Boolean(publicTextProblem(draft.bio, "bio"))}
            onChange={(e) => updatePublicDraft({ ...draft, bio: e.target.value })}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-3 text-foreground" />
        </label>
        <p className="text-xs text-muted-foreground">A apresentação pública não aceita números, telefones, WhatsApp, links, redes sociais nem e-mails, mesmo fragmentados. Contatos ficam no registro privado. Rascunhos de texto público permanecem por até 15 minutos nesta aba; justificativas e contatos não são armazenados.</p>
        {publicTextProblem(draft.bio, "bio") && <p role="alert" className="text-sm text-destructive">{publicTextProblem(draft.bio, "bio")}</p>}
        <p className="text-xs text-muted-foreground">Cidade-base, serviços e raio permanecem sujeitos às validações do cadastro profissional.</p>
      </div>}
      <label className="block text-sm font-semibold text-foreground">Motivo administrativo obrigatório
        <textarea required minLength={8} maxLength={400} rows={2} value={reason}
          placeholder="Por que esta alteração é necessária?"
          onChange={(e) => setReason(e.target.value)}
          className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-3 text-foreground" />
      </label>
      <button disabled={busy} type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-60 sm:w-auto">
        <Check className="h-4 w-4" /> {busy ? "Gravando no banco…" : "Confirmar e registrar"}
      </button>
    </form>}
    {advanced && <AdminTechnicianComprehensiveDraft key={advanced.id} technician={advanced}
      onClose={() => setAdvanced(null)} onSave={saveAdvanced}
      onArchived={(message) => {
        setAdvanced(null);
        setReload((value) => value + 1);
        onUpdated?.();
        setFeedback(message);
      }} />}
    {operating && <section className="mt-5 rounded-2xl border-2 border-primary/30 bg-card p-5 shadow-sm" aria-label="Editar condições operacionais do técnico">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-foreground">Condições operacionais de {operating.display_name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">A edição é auditada e exige uma justificativa. Contatos e estado de moderação ficam intactos.</p>
        </div>
        <button type="button" aria-label="Fechar condições operacionais" onClick={() => setOperating(null)} className="rounded-lg border border-input p-2"><X className="h-5 w-5" /></button>
      </div>
      <TechnicianOperationsEditor key={operating.id} technicianId={operating.id}
        coverageCityIds={operating.coverage_city_ids ?? []} mode="admin" />
    </section>}
    </div>
    {readError && <p role="alert" className="mt-4 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{readError}</p>}
    {loadingRows || rows === null ? <p role="status" className="mt-5 text-sm text-muted-foreground">Carregando página de técnicos…</p>
      : filtered.length === 0 ? <p className="mt-5 rounded-xl border border-border p-6 text-sm text-muted-foreground">{selectedTechnicianId ? "Técnico não encontrado ou sem permissão para consulta." : "Nenhum técnico encontrado neste filtro."}</p>
      : <ul className="mt-5 grid gap-3">{filtered.map((technician) => (
        <li key={technician.id} className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-start gap-3">
            <TechnicianAvatar name={technician.display_name} avatarPath={technician.avatar_path} className="h-14 w-14 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-foreground">{technician.display_name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{technician.city}{technician.state_uf ? "/" + technician.state_uf : ""} · {technician.region ?? "Região a confirmar"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{technician.specialties.join(" · ")}</p>
              {technician.bio && <p className="mt-2 text-sm text-foreground">{technician.bio}</p>}
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button type="button" onClick={() => choose(technician, "editar")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-input px-3 text-sm font-semibold text-foreground hover:bg-accent sm:w-auto"><Pencil className="h-4 w-4" /> Editar nome e apresentação</button>
            <button type="button" onClick={() => { setTarget(null); setOperating(null); setAdvanced(technician); }}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-primary/40 px-3 text-sm font-semibold text-foreground hover:bg-accent sm:w-auto">
              Editar cidade, categorias e contato privado
            </button>
            <button type="button" onClick={() => { setTarget(null); setAdvanced(null); setOperating(technician); }}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-primary/40 px-3 text-sm font-semibold text-foreground hover:bg-accent sm:w-auto">
              Editar equipamentos, períodos e km
            </button>
            {technician.status === "aprovado" && <button type="button" onClick={() => choose(technician, "suspender")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-amber-500/40 px-3 text-sm font-semibold text-foreground hover:bg-accent sm:w-auto"><ShieldAlert className="h-4 w-4" /> Suspender</button>}
            {technician.status === "suspenso" && <button type="button" onClick={() => choose(technician, "reativar")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground sm:w-auto"><RotateCcw className="h-4 w-4" /> Dessuspender</button>}
            {technician.status === "pendente" && <button type="button" onClick={() => choose(technician, "aprovar")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground sm:w-auto"><Check className="h-4 w-4" /> Aprovar</button>}
            {technician.status === "pendente" && <button type="button" onClick={() => choose(technician, "rejeitar")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-input px-3 text-sm font-semibold text-foreground sm:w-auto"><UserRoundX className="h-4 w-4" /> Rejeitar</button>}
            {technician.status === "rejeitado" && <button type="button" onClick={() => choose(technician, "revisar")} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-input px-3 text-sm font-semibold text-foreground sm:w-auto"><RotateCcw className="h-4 w-4" /> Reabrir análise</button>}
          </div>
        </li>
      ))}</ul>}
    {!selectedTechnicianId && <nav aria-label="Paginação administrativa de técnicos" className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground" role="status">
        {total.toLocaleString("pt-BR")} resultado(s) · Página {page + 1} de {pages} · 25 por página
      </p>
      <div className="flex gap-2">
        <button type="button" disabled={loadingRows || page === 0}
          onClick={() => { setPage((p) => Math.max(0, p - 1)); setTarget(null); setAdvanced(null); setOperating(null); }}
          className="min-h-11 rounded-lg border border-input px-4 text-sm disabled:opacity-40">Anterior</button>
        <button type="button" disabled={loadingRows || page + 1 >= pages}
          onClick={() => { setPage((p) => p + 1); setTarget(null); setAdvanced(null); setOperating(null); }}
          className="min-h-11 rounded-lg border border-input px-4 text-sm disabled:opacity-40">Próximo</button>
      </div>
    </nav>}
  </section>;
}
