import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SERVICE_MODALITIES, isServiceModality } from "@/lib/service-modality-contract";
import { listApprovedTechnicians } from "../lib/technicians.functions";
import { TechnicianSearchCard } from "@/components/technician-search-card";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { PageShell, EmptyState } from "../components/page-placeholder";
import { SponsoredPublicSlot } from "@/components/sponsored-public-slot";
import { useActiveCategories, categoryLabel } from "@/hooks/use-active-categories";
import { useActiveServices, serviceLabel } from "@/hooks/use-active-services";
import { useServiceLocality } from "@/hooks/use-service-locality";
import { rememberServiceLocality } from "@/lib/service-locality";
import { AutomaticSearchGps, ManualSearchGps } from "@/components/manual-search-gps";
import { useMunicipalities } from "@/hooks/use-municipalities";
import { discoveryChoices, rankDiscoverySuggestions, resolveDiscoveryChoice } from "@/lib/nearby-discovery";
import { normalizeChoice } from "@/lib/searchable-options";
import { DebouncedTextFilter } from "@/components/debounced-text-filter";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import { SearchMunicipalityChoice } from "@/components/search-municipality-choice";
import { clearDirectoryPendingFilters } from "@/lib/pending-search-filter";
import { BRAZIL_STATES } from "@/lib/service-taxonomy";
import { directoryServiceChoices } from "@/lib/technician-directory-service-choices";
import { neighborhoodCatalogFor, neighborhoodOptions } from "@/lib/neighborhood-sources";
import { groupTechniciansByDeclaredArea, localMatchLabel } from "@/lib/technician-local-ranking";
import { LegacyPublicArchive } from "../components/legacy-public-archive";
import { canShowLegacyArchive } from "../lib/legacy-archive-filters";
import { useEffect, useRef, useState } from "react";
import { prepareSearchAnalytics, recordSearch } from "@/lib/search-analytics";
import { discoveryAnalyticsAllowed, trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { guideDraftScope, openFreeHelp } from "@/lib/free-search-help";
import { directoryTriageProblem } from "@/lib/triage-draft";
import { ChevronDown, ListFilter, Search, ShieldCheck, SlidersHorizontal, UserRoundCheck, LifeBuoy, X } from "lucide-react";

/** Small contextual help inside *filtered directory results*, not a second blog.
 * Avoid importing the full editorial catalogue into the default search bundle.
 */
const CATEGORY_SEARCH_CONTEXT: Record<string, { title: string; advice: string }> = {
  automacao: {
    title: "Automação de ambientes e rotinas",
    advice: "Informe funções desejadas, equipamentos atuais e se a instalação precisa operar sem internet. Nunca envie senhas ou códigos de autenticação ao solicitar atendimento.",
  },
  comunicacoes: {
    title: "Interfonia, ramais e telefonia IP",
    advice: "Indique quantidade aproximada de pontos, central existente, problemas de rede e uso interno ou externo. Evite divulgar gravações e credenciais da operadora.",
  },
  computadores: {
    title: "Lentidão, diagnóstico e manutenção",
    advice: "Anote travamentos, lentidão em programas e sinais de aquecimento. Confirme o backup antes de autorizar formatação ou troca de peças.",
  },
  cftv: {
    title: "Câmeras, gravação e instalação",
    advice: "Explique as áreas que precisam de cobertura, iluminação, armazenamento e infraestrutura. Respeite a privacidade dos ambientes.",
  },
  redes: {
    title: "Wi-Fi, roteadores e conexão",
    advice: "Informe onde a conexão falha, se ocorre em mais de um aparelho e se o cabo funciona. Evite divulgar senhas ou restaurar o roteador sem orientação.",
  },
  impressoras: {
    title: "Impressora offline e manutenção",
    advice: "Indique marca, modelo, tipo de conexão e mensagem de erro. Confira a fila de impressão sem expor documentos confidenciais.",
  },
  software: {
    title: "Sistemas, backup e recuperação",
    advice: "Identifique arquivos essenciais, programas e cópias testadas. Caso haja falha física no disco, evite testes repetidos que possam piorar a perda.",
  },
  climatizacao: {
    title: "Ar-condicionado sem resfriamento",
    advice: "Informe o modo selecionado, ventilação, modelo e sinais de falha. Não abra painéis elétricos nem manipule refrigerante sem profissional qualificado.",
  },
};

const searchSchema = z.object({
  especialidade: fallback(z.string(), "Todas").default("Todas"),
  cidade: fallback(z.string(), "").default(""),
  regiao: fallback(z.string(), "").default(""),
  servico: fallback(z.string(), "").default(""),
  uf: fallback(z.string(), "").default(""),
  bairro: fallback(z.string(), "").default(""),
  prioridade: fallback(z.string(), "").default(""),
  modalidade: fallback(z.string().refine(value => value === "" || isServiceModality(value)), "").default(""),
  pagina: fallback(z.coerce.number().int().min(1).max(1000), 1).default(1),
});

export const Route = createFileRoute("/tecnicos/")({
  validateSearch: zodValidator(searchSchema),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listApprovedTechnicians({ data: deps }),
  head: () => ({
    meta: [
      { title: "Técnicos de CFTV e informática por cidade — Encontre um Técnico" },
      { name: "description", content: "Procurando técnico perto de mim? Consulte profissionais de informática, CFTV e redes com prioridade à região aproximada, quando disponível. Filtre por cidade, UF ou serviço." },
      { property: "og:title", content: "Técnicos de CFTV e informática por cidade — Encontre um Técnico" },
      { property: "og:description", content: "Encontre técnicos por especialidade e cidade. Resultados regionais são priorizados quando há uma referência aproximada disponível." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: "https://www.encontreumtecnico.com.br/tecnicos" },
    ],
    links: [{ rel: "canonical", href: "https://www.encontreumtecnico.com.br/tecnicos" }],
  }),
  component: TechniciansPage,
});

function trackFilter(filter: "especialidade" | "cidade" | "regiao" | "servico" | "uf" | "bairro", value: string) {
  if (!value.trim() || value === "Todas") return;
  if (filter === "especialidade" || filter === "servico") trackDiscoveryEvent("specialty_confirmed");
  if (filter === "cidade" || filter === "uf") trackDiscoveryEvent("location_selected");
}

function TechniciansPage() {
  const search = Route.useSearch();
  const { categories, loading: catalogLoading, error: catalogError } = useActiveCategories();
  const { services, loading: servicesLoading, error: servicesError } = useActiveServices();
  const technicians = Route.useLoaderData();
  const navigate = useNavigate({ from: "/tecnicos/" });
  const lastRecorded = useRef("");
  const [consentRevision, setConsentRevision] = useState(0);
  const [filterResetRevision, setFilterResetRevision] = useState(0);
  const [locationOpen, setLocationOpen] = useState(false);
  const locationToggleRef = useRef<HTMLButtonElement>(null);
  function closeLocationEditor() { setLocationOpen(false); requestAnimationFrame(() => locationToggleRef.current?.focus({preventScroll:true})); }
  const autoLocationApplied = useRef(false);
  const { area: regionalHint, loading: locating } = useServiceLocality();
  const { cities: hintMunicipalities, loading: validatingHint, error: hintError } = useMunicipalities(regionalHint?.uf ?? "");
  const { cities: analyticsMunicipalities, error: analyticsMunicipalitiesError } = useMunicipalities(search.uf);
  useEffect(() => {
    if (autoLocationApplied.current || search.uf || search.cidade || search.bairro || search.regiao ||
      search.prioridade === "nacional" || search.pagina > 1 || !regionalHint) return;
    const city = hintMunicipalities.find(item => normalizeChoice(item.name) === normalizeChoice(regionalHint.city));
    if (!city) return;
    autoLocationApplied.current = true;
    void navigate({ search: prev => ({ ...prev, cidade: city.name, uf: city.uf, bairro: regionalHint.neighborhood, prioridade: "regiao", pagina: 1 }), replace: true });
  }, [regionalHint, hintMunicipalities, search.uf, search.cidade, search.bairro, search.regiao, search.prioridade, search.pagina, navigate]);
  // Keep advanced controls mounted to preserve debounced drafts while collapsed.
  const [showAdvanced, setShowAdvanced] = useState(
    () => Boolean(search.bairro || search.regiao),
  );
  useEffect(() => {
    if (search.bairro || search.regiao) {
      setShowAdvanced(true);
    }
  }, [search.bairro, search.regiao]);
  useEffect(() => {
    const changed = () => setConsentRevision(value => value + 1);
    window.addEventListener("eut-consent-changed", changed);
    return () => window.removeEventListener("eut-consent-changed", changed);
  }, []);
  const prioritizeRegion = search.prioridade === "regiao" && Boolean(search.uf || search.cidade.trim());
  const hasDeclaredLocation = Boolean(search.uf || search.cidade.trim());
  const operationalArea = { uf: search.uf, cidade: search.cidade, bairro: search.bairro, operational: prioritizeRegion || Boolean(search.cidade.trim() && !search.bairro.trim() && !search.regiao.trim()), modalidade: search.modalidade };
  const regionalGroups = prioritizeRegion
    ? groupTechniciansByDeclaredArea(technicians, operationalArea)
    : null;
  const localCount = regionalGroups?.local.length ?? technicians.length;
  const alternativesCount = regionalGroups ? regionalGroups.radius.length + regionalGroups.nearby.length + regionalGroups.remote.length + regionalGroups.sameState.length + regionalGroups.otherStates.length : 0;
  useEffect(() => {
    if (search.pagina !== 1 || catalogLoading) return;
    // Wait for the official municipality list before recording a known UF.
    if (search.cidade && BRAZIL_STATES.some(uf => uf === search.uf)
        && analyticsMunicipalities.length === 0 && !analyticsMunicipalitiesError) return;
    const input = prepareSearchAnalytics(search, categories, analyticsMunicipalities, technicians.length);
    if (!input) return;
    const key = JSON.stringify([search.especialidade, search.servico, search.cidade, search.uf, search.regiao, search.bairro, search.prioridade, search.modalidade]);
    const timer = setTimeout(() => {
      if (key === lastRecorded.current || !discoveryAnalyticsAllowed()) return;
      lastRecorded.current = key;
      void recordSearch(input);
      trackDiscoveryEvent("search_completed", { local_only: prioritizeRegion, has_alternatives: alternativesCount > 0 });
      if (localCount === 0) trackDiscoveryEvent("search_no_results", { local_only: prioritizeRegion, has_alternatives: alternativesCount > 0 });
    }, 800);
    return () => clearTimeout(timer);
  }, [search.especialidade, search.cidade, search.regiao, search.servico, search.uf, search.bairro, search.prioridade, search.modalidade, search.pagina, technicians.length, localCount, alternativesCount, prioritizeRegion, consentRevision, categories, catalogLoading, analyticsMunicipalities, analyticsMunicipalitiesError]);

  const searchArea = [search.bairro, search.cidade, search.uf].filter(Boolean).join(" · ");
  const bairroCatalog = neighborhoodCatalogFor({ city: search.cidade, uf: search.uf });
  // The shared opener snapshots validated category/service slugs and modality from
  // the directory URL. Never pass an unresolved slug as a human-readable service.
  const helpContext = { city: search.cidade, uf: search.uf, neighborhood: search.bairro,
    placement: "directory-results" };

  function openDirectoryHelp(placement = "directory-results") {
    const initialProblem = directoryTriageProblem(search);
    const scope = initialProblem ? guideDraftScope(search.especialidade) : undefined;
    openFreeHelp({ ...helpContext, placement,
      ...(initialProblem ? { initialProblem, mode: "managed" as const } : {}),
      ...(scope ? { draftScope: scope } : {}),
    });
  }

  useEffect(() => {
    if (technicians.length > 0 || !searchArea || search.pagina > 1) return;
    // One contextual invitation per browser tab; never nag on every filter.
    const popup = window.setTimeout(() => {
      try {
        if (sessionStorage.getItem("eut-free-help-invite") === "seen") return;
        sessionStorage.setItem("eut-free-help-invite", "seen");
      } catch { /* Session storage unavailable: the button remains available. */ }
      openDirectoryHelp("directory-empty");
    }, 850);
    return () => window.clearTimeout(popup);
  }, [technicians.length, searchArea, search.cidade, search.uf, search.bairro, search.especialidade, search.regiao, search.prioridade, search.modalidade, search.servico, search.pagina]);

  const specialty = categories.some((c) => c.slug === search.especialidade)
    ? search.especialidade
    : "Todas";
  const choices = discoveryChoices(categories, services);
  const directoryServiceOptions = directoryServiceChoices(services, categories, specialty, "", search.servico);

  const update = (patch: Partial<typeof search>) => {
    if (!("pagina" in patch) && Object.entries(patch).some(([key, value]) => search[key as keyof typeof search] !== value)) trackDiscoveryEvent("search_started");
    if ("uf" in patch || "cidade" in patch || "prioridade" in patch) autoLocationApplied.current = true;
    return navigate({ search: (prev) => ({ ...prev, ...patch, pagina: patch.pagina ?? 1 }), replace: true });
  };

  const broadenToState = () => {
    clearDirectoryPendingFilters();
    setFilterResetRevision(value => value + 1);
    void update({ cidade: "", bairro: "", regiao: "", prioridade: "" });
  };

  const considerRemote = () => {
    // Explicit visitor opt-in. Preserve problem/category and requested area,
    // but broaden the pool to professionals who actually declare remote support.
    if (search.modalidade !== "remote") trackDiscoveryEvent("service_modality_selected", { modality: "remote" });
    void update({ modalidade: "remote", prioridade: hasDeclaredLocation ? "regiao" : "nacional" });
  };

  const clearAllFilters = () => {
    // Cancel pending same-tab drafts before remounting the debounced fields.
    // Otherwise a stale keystroke may repopulate a cleared search.
    clearDirectoryPendingFilters();
    setFilterResetRevision(value => value + 1);
    update({ especialidade: "Todas", servico: "", bairro: "", regiao: "", modalidade: "" });
  };

  return (
    <PageShell>
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:pt-8">
        <div className="relative isolate overflow-hidden rounded-[28px] border border-brand-glow/20 bg-gradient-to-br from-brand-navy via-[#173d61] to-brand-navy px-5 py-7 text-brand-navy-foreground shadow-soft sm:px-8 sm:py-9">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-32 h-72 w-72 rounded-full bg-brand-glow/15 blur-3xl" />
          <span className="relative inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-brand-glow"><ListFilter className="h-4 w-4" aria-hidden="true" /> Diretório de profissionais</span>
          <h1 className="relative mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Encontre técnicos na sua região</h1>
          <p className="relative mt-3 max-w-2xl text-sm leading-6 text-white/85">
            Encontre técnicos por serviço, especialidade e cidade, com resultados organizados para facilitar sua escolha.
          </p>
          <div className="relative mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white/90">
            <ShieldCheck className="h-4 w-4 text-brand-glow" aria-hidden="true" /> Contatos particulares continuam protegidos
          </div>
        </div>

        <section aria-label="Filtros da busca" className="relative z-10 mt-5 rounded-2xl border border-primary/20 bg-card p-4 shadow-soft sm:p-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-card-foreground">
            <Search className="h-5 w-5 text-primary" aria-hidden="true" /> Encontre um profissional
          </div>
          <div className="mt-3 grid gap-3">
            <label htmlFor="filtro-especialidade" className="text-xs font-semibold text-muted-foreground">Serviço ou especialidade</label>
            <SearchableChoice id="filtro-especialidade" value={search.servico ? "service:" + search.servico : specialty === "Todas" ? "" : specialty}
              options={[{ value: "", label: "Todas as categorias" }, ...choices]} clearOnEdit={false}
              rankOptions={(options, query) => rankDiscoverySuggestions(options, query, categories, services)}
              placeholder="Ex.: meu notebook não liga"
              onChange={value => {
                const label = choices.find(option => option.value === value)?.label ?? "";
                const selection = resolveDiscoveryChoice(choices, label, value, categories, services);
                if (selection) { update(selection); trackFilter("especialidade", selection.especialidade); }
              }}
              className="min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring" />
            {catalogLoading && <p role="status" className="text-xs text-muted-foreground">Carregando especialidades…</p>}
            {catalogError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as especialidades. Você pode buscar por cidade.</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-foreground">{searchArea ? `Buscando em ${searchArea}` : locating ? "Identificando sua região…" : search.prioridade === "nacional" ? "Todo o Brasil (escolhido)" : "Região ainda não detectada"}</span>
              <button type="button" ref={locationToggleRef} aria-expanded={locationOpen} aria-controls="localidade-busca-diretorio"
                onClick={() => setLocationOpen(value => !value)} className="min-h-11 px-3 text-sm font-bold text-primary underline underline-offset-4">{locationOpen ? "Fechar localização" : "Alterar localização"}</button>
            </div>
            <div id="localidade-busca-diretorio" hidden={!locationOpen}>
              {locationOpen && <div className="grid gap-3">
                <SearchMunicipalityChoice unified key={`filtro-cidade-${search.uf}-${filterResetRevision}`} id="filtro-cidade" uf={search.uf} city={search.cidade}
                  onChange={(cidade, uf, _id, bairro = "") => { rememberServiceLocality({city:cidade,uf,neighborhood:bairro,source:"manual"}); void update({ cidade, uf, bairro, regiao: "", prioridade: "regiao" }); trackFilter("cidade", cidade); closeLocationEditor(); }} />
                <ManualSearchGps onLocated={area => { rememberServiceLocality({...area,source:"gps"}); void update({cidade:area.city,uf:area.uf,bairro:area.neighborhood,regiao:"",prioridade:"regiao"}); closeLocationEditor(); }} />
                <button type="button" className="min-h-11 text-left text-sm font-semibold text-primary underline" onClick={() => { update({ uf: "", cidade: "", bairro: "", regiao: "", prioridade: "nacional" }); closeLocationEditor(); }}>Consultar todo o Brasil</button>
              </div>}
            </div>
            {!searchArea && !locating && !validatingHint && (!regionalHint || hintError || (hintMunicipalities.length > 0 && !hintMunicipalities.some(item => normalizeChoice(item.name) === normalizeChoice(regionalHint.city)))) && !locationOpen && search.prioridade !== "nacional" && <AutomaticSearchGps onLocated={area => {
              rememberServiceLocality({...area,source:"gps"}); void update({cidade:area.city,uf:area.uf,bairro:area.neighborhood,regiao:"",prioridade:"regiao"});
            }} />}
          </div>
          <div className="mt-3">
            <label htmlFor="filtro-modalidade" className="text-xs font-semibold text-muted-foreground">Modalidade de atendimento (opcional)</label>
            <select id="filtro-modalidade" value={search.modalidade}
              onChange={event => { const value = event.target.value; if ((value === "" || isServiceModality(value)) && value !== search.modalidade) { void update({ modalidade: value }); if (isServiceModality(value)) trackDiscoveryEvent("service_modality_selected", { modality: value }); } }}
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <option value="">Todas as modalidades</option>
              {SERVICE_MODALITIES.map(({code,label}) => <option key={code} value={code}>{code === "bench" ? "Reparo em bancada (logística a combinar)" : label}</option>)}
            </select>
            {search.modalidade && <p className="mt-1 text-xs text-muted-foreground">Somente profissionais que declararam esta modalidade. Confirme disponibilidade e logística diretamente.</p>}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <button type="button" aria-expanded={showAdvanced} aria-controls="filtros-avancados"
              onClick={() => setShowAdvanced(value => !value)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/30 bg-accent/60 px-4 text-sm font-bold text-primary transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Mais filtros
              {[search.servico, search.bairro, search.regiao, prioritizeRegion ? "regiao" : ""].filter(Boolean).length > 0 &&
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                  {[search.servico, search.bairro, search.regiao, prioritizeRegion ? "regiao" : ""].filter(Boolean).length}
                </span>}
              <ChevronDown className={"h-4 w-4 transition-transform motion-reduce:transition-none " + (showAdvanced ? "rotate-180" : "")} aria-hidden="true" />
            </button>
            {Boolean(search.especialidade !== "Todas" || search.servico || search.uf || search.cidade || search.bairro || search.regiao || search.prioridade || search.modalidade) && (
              <button type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <X className="h-4 w-4" aria-hidden="true" /> Limpar filtros
              </button>
            )}
          </div>
          <div id="filtros-avancados" role="region" aria-label="Filtros avançados" className={showAdvanced ? "mt-3 grid gap-3 border-t border-border pt-4 sm:grid-cols-3" : "hidden"}>
          <div>
            <label htmlFor="filtro-servico" className="block text-xs font-medium text-muted-foreground">Serviço específico</label>
            <SearchableChoice id="filtro-servico" value={search.servico} clearOnEdit={false}
              options={[{value: "", label: "Todos os serviços"}, ...directoryServiceOptions.map(service => ({value: service.slug, label: service.label, detail: categoryLabel(service.category_slug, categories)}))]}
              placeholder="Ex.: instalação, Wi-Fi, computadores"
              onChange={(value) => { update({ servico: value }); trackFilter("servico", value); }}
              className="mt-1 min-h-12 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring" />
            {servicesLoading && <p role="status" className="mt-1 text-xs text-muted-foreground">Carregando serviços…</p>}
            {servicesError && <p role="alert" className="mt-1 text-sm text-destructive">Lista de serviços indisponível. A busca por especialidade continua disponível.</p>}
          </div>
          <DebouncedTextFilter
            key={`filtro-bairro-${search.uf}-${search.cidade}-${filterResetRevision}`}
            id="filtro-bairro"
            label="Bairro"
            list={bairroCatalog ? "eut-bairro-diretorio" : undefined}
            value={search.bairro}
            placeholder="Ex.: Centro"
            onCommit={(value) => update({ bairro: value })}
            onBlurTrack={(value) => trackFilter("bairro", value)}
          />
          {bairroCatalog && <div className="text-xs text-muted-foreground sm:col-span-3">
            <datalist id="eut-bairro-diretorio">
              {neighborhoodOptions(bairroCatalog).map(bairro => <option key={bairro} value={bairro} />)}
            </datalist>
            Bairros sugeridos pela <a className="text-primary underline" href={bairroCatalog.sourceUrl}
              target="_blank" rel="noopener noreferrer">prefeitura</a>; você pode digitar outra denominação.
          </div>}
          <DebouncedTextFilter
            key={`filtro-regiao-${search.uf}-${search.cidade}-${filterResetRevision}`}
            id="filtro-regiao"
            label="Região"
            value={search.regiao}
            placeholder="Ex.: Zona Sul"
            onCommit={(value) => update({ regiao: value })}
            onBlurTrack={(value) => trackFilter("regiao", value)}
          />
            <div className="sm:col-span-3">
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-4">
          <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
            <input
              type="checkbox" checked={prioritizeRegion}
              disabled={!hasDeclaredLocation}
              onChange={(event) => update({ prioridade: event.target.checked ? "regiao" : "" })}
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <span>
              <strong>Priorizar minha região</strong>
              <span className="mt-1 block text-xs text-muted-foreground">Exibe primeiro as áreas informadas e mantém alternativas de outras regiões.</span>
            </span>
          </label>
          {!hasDeclaredLocation && (
            <p className="text-xs text-muted-foreground">Informe o estado (UF) ou município para ativar.</p>
          )}
        </div>
            </div>
          </div>
        </section>
        <SponsoredPublicSlot slotKey="search.top" routePath="/tecnicos" />
        <div aria-live="polite" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-gradient-to-r from-brand-navy via-[#173d61] to-brand-navy px-5 py-4 text-brand-navy-foreground shadow-sm">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-brand-glow">
              <UserRoundCheck className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-white">{localCount} {localCount === 1 ? "profissional" : "profissionais"} {regionalGroups ? "associados à localidade nesta página" : "nesta página"}</h2>
              <p className="text-xs text-white/80">{searchArea || "Em todo o Brasil"} · {regionalGroups ? `${alternativesCount} ${alternativesCount === 1 ? "alternativa de outra localidade" : "alternativas de outras localidades"} em seções separadas` : "Perfis públicos declarados"}</p>
            </div>
          </div>
        </div>
        <div className="mt-4">
          {(() => {
            // Keep actual cards in the results area, before contextual guidance.
            const renderCards = (rows: typeof technicians) => (
              <ul className="grid min-w-0 gap-4 md:grid-cols-2 lg:gap-5">
                {rows.map((t) => (
                  <li key={t.id} className="min-w-0">
                    <TechnicianSearchCard
                      technician={t}
                      categories={categories}
                      services={services}
                      localMatch={hasDeclaredLocation ? localMatchLabel(t, {
                        ...operationalArea,
                      }) : null}
                    />
                  </li>
                ))}
              </ul>
            );
            return technicians.length === 0 ? (
              search.pagina > 1 ? (
                <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
                  <h2 className="text-lg font-bold text-foreground">Esta página da busca não tem resultados</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Pode haver técnicos nas páginas anteriores. Volte à primeira página mantendo os filtros da pesquisa.
                  </p>
                  <button type="button" onClick={() => void update({ pagina: 1 })}
                    className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    Voltar à primeira página
                  </button>
                </div>
              ) : (
            <div className="space-y-4">
              <EmptyState
                title="Nenhum técnico encontrado com estes filtros"
                description={search.modalidade ? "Nenhum perfil elegível declarou esta modalidade para os filtros escolhidos. Outros profissionais podem não ter informado a modalidade; isso não confirma cobertura ou disponibilidade." : "Ainda não encontramos um profissional com perfil ativo para esta pesquisa. Você pode registrar sua necessidade ou, se é profissional, criar seu perfil no portal novo. Cadastros antigos em conferência não são apresentados como técnicos disponíveis."}
              />
              {search.modalidade !== "remote" && <button type="button" onClick={considerRemote}
                className="min-h-11 rounded-xl border border-primary/40 px-4 py-2 text-sm font-bold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Consultar suporte remoto declarado
              </button>}
              {search.modalidade && <button type="button" onClick={() => void update({ modalidade: "" })}
                className="min-h-11 rounded-xl border border-primary/40 px-4 py-2 text-sm font-bold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Ver todas as modalidades
              </button>}
              {search.uf && search.cidade.trim() && (
                <button type="button" onClick={broadenToState}
                  className="min-h-11 rounded-xl border border-primary/40 px-4 py-2 text-sm font-bold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  Ampliar busca para todo o estado ({search.uf})
                </button>
              )}
              <div className="rounded-2xl border border-primary/25 bg-gradient-to-r from-brand-navy to-primary p-6 text-white shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/75"><LifeBuoy className="h-4 w-4" aria-hidden="true" /> Ajuda da equipe · gratuita nesta fase</p>
                    <h2 className="mt-2 text-xl font-bold text-white">Não encontrou técnico{searchArea ? " em " + searchArea : " para sua necessidade"}?</h2>
                    <p className="mt-2 max-w-xl text-sm text-white/85">Conte o que você precisa. Recebemos seu pedido de ajuda sem cobrar. Não há promessa de disponibilidade nem liberação de contato privado.</p>
                  </div>
                  <button type="button" onClick={() => openDirectoryHelp()}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-brand-navy shadow-sm transition-colors hover:bg-white/90">
                    <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Pedir ajuda grátis
                  </button>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-card p-5">
                  <h2 className="text-base font-semibold text-card-foreground">
                    Precisa de atendimento?
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Registre sua necessidade na área do cliente. Se você já usou a triagem,
                    sua descrição poderá ser recuperada após o login.
                    Esse registro é privado: não envia mensagens a profissionais,
                    não reserva atendimento e não libera contatos.
                    A solicitação só é compartilhada quando o cliente escolher
                    um técnico e autorizar explicitamente.
                  </p>
                  <Link
                    to="/area-cliente"
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Registrar minha necessidade
                  </Link>
                </div>
                <div className="rounded-lg border border-border bg-card p-5">
                  <h2 className="text-base font-semibold text-card-foreground">
                    Você é técnico e quer ser encontrado?
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Cadastre-se gratuitamente no novo portal. Escolha os serviços que
                    realmente executa, sua cidade e regiões atendidas.
                    Não precisa ter tido conta no site anterior.
                  </p>
                  <Link
                    to="/entrar"
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5"
                  >
                    Criar meu perfil profissional
                  </Link>
                </div>
              </div>
            </div>
              )
          ) : regionalGroups ? (
            <div className="space-y-7">
              <section aria-label="Atendimento declarado na localidade pesquisada" className="space-y-3">
                <div>
                  <h2 className="text-lg font-extrabold text-foreground">Atendimento declarado {search.cidade.trim() ? `em ${search.cidade}${search.uf ? `/${search.uf}` : ""}` : `no estado ${search.uf}`}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{localCount} {localCount === 1 ? "perfil associado" : "perfis associados"} por cidade-base ou cobertura municipal/estadual declarada; isso não garante disponibilidade.</p>
                </div>
                {regionalGroups.local.length > 0 ? renderCards(regionalGroups.local) : (
                  <div role="status" className="rounded-2xl border border-primary/25 bg-accent/50 p-5 sm:p-6">
                    <h3 className="text-base font-bold text-foreground">{search.cidade.trim() && technicians.every(t => t.search_coverage?.municipalityId === undefined) ? "Município não confirmado no catálogo IBGE" : `Ainda não há técnico com atendimento declarado ${search.cidade.trim() ? "nesta cidade" : "neste estado"}`}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">Você pode alterar a cidade ou pedir ajuda. Opções de outras localidades ficam separadas e só aparecem ao abrir as alternativas.</p>
                    <div className="mt-4 flex flex-wrap gap-2">
              {search.modalidade !== "remote" && <button type="button" onClick={considerRemote}
                className="min-h-11 rounded-xl border border-primary/40 px-4 py-2 text-sm font-bold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Consultar suporte remoto declarado
              </button>}
              {search.uf && search.cidade.trim() && (
                <button type="button" onClick={broadenToState}
                  className="min-h-11 rounded-xl border border-primary/40 px-4 py-2 text-sm font-bold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  Ampliar busca para todo o estado ({search.uf})
                </button>
              )}
                    <button type="button" onClick={() => openDirectoryHelp()}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90">
                      <LifeBuoy className="h-4 w-4" aria-hidden="true" /> Pedir ajuda para minha região
                    </button>
                    </div>
                  </div>
                )}
              </section>
              {regionalGroups.radius.length > 0 && (
                <details aria-label="Alternativas por raio declarado" className="space-y-3 border-t border-border pt-6">
                  <summary className="cursor-pointer font-bold text-primary">Ver opções pelo raio de deslocamento declarado</summary>
                  <p className="text-sm text-muted-foreground">A distância em linha reta entre os centros municipais de referência do IBGE cabe no raio informado. Não é distância até você, trajeto rodoviário ou confirmação de atendimento nesta cidade.</p>
                  {renderCards(regionalGroups.radius)}
                </details>
              )}
              {regionalGroups.nearby.length > 0 && (
                <details aria-label="Alternativas de municípios próximos" className="space-y-3 border-t border-border pt-6">
                  <summary className="cursor-pointer font-bold text-primary">Ver profissionais com cidade-base próxima</summary>
                  <p className="text-sm text-muted-foreground">Municípios até 50 km entre centros de referência do IBGE. A proximidade não confirma cobertura, deslocamento, preço ou disponibilidade.</p>
                  {renderCards(regionalGroups.nearby)}
                </details>
              )}
              {regionalGroups.remote.length > 0 && (
                <details aria-label="Alternativas de suporte remoto declarado" className="space-y-3 border-t border-border pt-6">
                  <summary className="cursor-pointer font-bold text-primary">Ver opções de suporte remoto de outras localidades</summary>
                  <p className="text-sm text-muted-foreground">Estes profissionais declaram suporte remoto. Confirme se o problema permite essa modalidade e se o profissional pode atender; não é cobertura presencial.</p>
                  {renderCards(regionalGroups.remote)}
                </details>
              )}
              {regionalGroups.sameState.length > 0 && (
                <details aria-label="Alternativas de outros municípios do estado" className="space-y-3 border-t border-border pt-6">
                  <summary className="cursor-pointer font-bold text-primary">Ver opções de outras cidades de {search.uf}</summary>
                  <p className="text-sm text-muted-foreground">Esses profissionais estão no mesmo estado, mas não declararam atendimento à cidade pesquisada.</p>
                  {renderCards(regionalGroups.sameState)}
                </details>
              )}
              {regionalGroups.otherStates.length > 0 && (
                <details aria-label="Sugestões nacionais de outras localidades" className="space-y-3 border-t border-border pt-6">
                  <summary className="cursor-pointer font-bold text-primary">{search.uf ? "Ver opções de outros estados" : "Ver opções de outras regiões"}</summary>
                  <p className="text-sm text-muted-foreground">Esses perfis não declaram atender à localidade pesquisada. Confirme a área de cobertura antes de solicitar atendimento.</p>
                  {renderCards(regionalGroups.otherStates)}
                </details>
              )}
            </div>
          ) : renderCards(technicians);
          })()}
        </div>
        <nav aria-label="Paginação do diretório" className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {search.pagina > 1 && <button type="button" onClick={() => void update({ pagina: search.pagina - 1 })}
            className="min-h-11 rounded-xl border border-primary/40 px-4 text-sm font-bold text-primary">Página anterior</button>}
          <span className="text-sm text-muted-foreground">Página {search.pagina}</span>
          {technicians.length >= 100 && search.pagina < 1000 && <button type="button" onClick={() => void update({ pagina: search.pagina + 1 })}
            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground">Próxima página</button>}
        </nav>
        {CATEGORY_SEARCH_CONTEXT[search.especialidade] && (
          <aside aria-label="Orientações da especialidade selecionada"
            className="mt-5 flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="font-bold text-foreground">{CATEGORY_SEARCH_CONTEXT[search.especialidade]?.title}</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                {CATEGORY_SEARCH_CONTEXT[search.especialidade]?.advice}
              </p>
            </div>
            <Link to="/servicos/$categoria" params={{ categoria: search.especialidade }}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-primary/30 px-4 text-sm font-semibold text-primary hover:bg-primary/10">
              Ver informações e profissionais desta categoria →
            </Link>
          </aside>
        )}
<p className="mx-auto my-5 w-full max-w-6xl px-4 text-sm leading-7 text-muted-foreground">Em dúvida sobre qual especialidade escolher? Os <a href="/guias" className="font-semibold text-primary underline underline-offset-2">guias de diagnóstico</a> ajudam a descrever o problema. Se precisar de atendimento presencial, consulte a <a href="/cobertura" className="font-semibold text-primary underline underline-offset-2">cobertura da rede</a> e confirme com o técnico se há taxa de visita.</p>
        <LegacyPublicArchive show={canShowLegacyArchive(search)} />
      </section>
    </PageShell>
  );
}
