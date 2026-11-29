import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BookOpenText, MapPin, Search, Stethoscope } from "lucide-react";
import { useEffect, useImperativeHandle, useState, type KeyboardEvent, type Ref } from "react";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import type { useActiveCategories } from "@/hooks/use-active-categories";
import type { useActiveServices } from "@/hooks/use-active-services";
import { useMunicipalities } from "@/hooks/use-municipalities";
import { discoveryChoices, resolveDiscoveryChoice } from "@/lib/nearby-discovery";
import { BRAZIL_STATES, BRAZIL_STATE_NAMES } from "@/lib/service-taxonomy";
import { readUiTextDraft, saveUiTextDraft } from "@/lib/unsent-ui-draft";
import { openFreeHelp, type FreeHelpContext } from "@/lib/free-search-help";
import { SERVICE_MODALITIES, isServiceModality, type ServiceModality } from "@/lib/service-modality-contract";
import { lp4GuideFor } from "./knowledge";
import { analyzeLp4Problem, LP4_TRIAGE_MAX, LP4_TRIAGE_MIN, type Lp4Triage } from "./triage";
import type { Lp4Intent } from "./discovery";
import type { RegionalPreviewRequest } from "./regional-preview";

const stateOptions = BRAZIL_STATES.map(uf => ({
  value: uf, label: `${BRAZIL_STATE_NAMES[uf]} (${uf})`, displayLabel: uf, keywords: uf,
}));
const INPUT = "lp4-search-input";
const ALL = "Todas";
type Tab = "quick" | "symptom";

export type Lp4ConsoleHelp = { open: () => void };

export function Lp4SearchConsole({catalog, serviceCatalog, intent = null, onPreview, onPreviewReset, helpRef}: {
  catalog: ReturnType<typeof useActiveCategories>;
  serviceCatalog: ReturnType<typeof useActiveServices>;
  intent?: Lp4Intent | null;
  onPreview?: (request: RegionalPreviewRequest) => void;
  onPreviewReset?: () => void;
  helpRef?: Ref<Lp4ConsoleHelp>;
}) {
  const navigate = useNavigate();
  const { categories, loading: categoriesLoading, error: categoriesError } = catalog;
  const { services, loading: servicesLoading, error: servicesError } = serviceCatalog;
  const [mode, setMode] = useState<Tab>("quick");
  const [choice, setChoice] = useState("");
  const [choiceRevision, setChoiceRevision] = useState(0);
  const [modality, setModality] = useState<ServiceModality | "">("");
  const [exampleCategory, setExampleCategory] = useState("");
  const [exampleNotice, setExampleNotice] = useState("");
  const [uf, setUf] = useState("");
  const [cityId, setCityId] = useState("");
  // Free text stays in memory here; only the existing, explicitly opened
  // assistance wizard handles its own private, isolated unsent draft.
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [triage, setTriage] = useState<Lp4Triage | null>(null);
  const [ready, setReady] = useState(false);
  const { cities, loading: cityLoading, error: cityError, retry } = useMunicipalities(uf);
  const choices = discoveryChoices(categories, services);
  const city = cities.find(item => String(item.id) === cityId && item.uf === uf);
  const catalogReady = !categoriesLoading && !categoriesError;
  const suggestion = triage?.kind === "known" && catalogReady &&
    categories.some(item => item.slug === triage.category && item.label === triage.label) ? triage : null;
  const relatedGuide = suggestion ? lp4GuideFor(suggestion.category) : null;
  const triageUnavailable = triage?.kind === "unavailable" || (triage?.kind === "known" && !suggestion);

  const selected = choice === ALL ? { especialidade: ALL, servico: "" }
    : choice && choices.some(item => item.value === choice) ? resolveDiscoveryChoice(choices, "", choice, categories, services) : null;
  // A previous result must never be presented under a different or invalid
  // confirmed selection. This only clears state; no search on field edits.
  useEffect(() => { onPreviewReset?.(); }, [onPreviewReset, mode, selected?.especialidade, selected?.servico, city?.id, uf, modality]);

  useEffect(() => {
    const draft = readUiTextDraft("lp4-search");
    if (draft) {
      const storedUf = draft["uf"] ?? "";
      setUf(stateOptions.some(item => item.value === storedUf) ? storedUf : "");
      setCityId(draft["municipality"] ?? "");
      setChoice(draft["specialty"] ?? "");
      const saved = draft["modality"];
      if (isServiceModality(saved)) setModality(saved);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) saveUiTextDraft("lp4-search", { specialty: choice, uf, municipality: cityId, modality });
  }, [ready, choice, uf, cityId, modality]);

  useEffect(() => {
    if (!intent || !ready) return;
    if (intent.kind === "category") {
      if (!categories.some(item => item.slug === intent.category)) return;
      setMode("quick"); setChoice(intent.category); setChoiceRevision(value => value + 1);
      document.getElementById("lp4-tab-quick")?.focus();
    } else if (intent.kind === "modality") {
      setMode("quick"); setModality(intent.modality);
      document.getElementById("lp4-tab-quick")?.focus();
    } else {
      if (!categories.some(item => item.slug === intent.category)) return;
      setMode("symptom");
      // A visitor who has already written their own description keeps it.
      // A previous unedited editorial example can be replaced.
      if (!problem.trim() || exampleCategory) { setTriage(null); setProblem(intent.problem); setExampleCategory(intent.category); setExampleNotice("Exemplo inserido. Edite livremente antes de continuar."); }
      else setExampleNotice("Sua descrição anterior foi preservada. Edite-a se quiser trocar de problema.");
      document.getElementById("lp4-tab-symptom")?.focus();
    }
    setError("");
  // Each card click creates a new intent; state edits must not replay it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent, ready]);

  function chooseMode(next: Tab) {
    setMode(next);
    setError("");
  }
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "quick" : event.key === "End" ? "symptom" : mode === "quick" ? "symptom" : "quick";
    chooseMode(next);
    document.getElementById("lp4-tab-" + next)?.focus();
  }
  function changeUf(next: string) {
    if (next !== uf) { setUf(next); setCityId(""); }
    setError("");
  }

  function analyzeProblem() {
    if (!ready) return;
    const result = analyzeLp4Problem(problem, categories, catalogReady);
    if (result.kind === "invalid") {
      setTriage(null);
      setError(`Descreva o sintoma com pelo menos ${LP4_TRIAGE_MIN} caracteres para analisar.`);
      document.getElementById("lp4-problem")?.focus();
      return;
    }
    setError("");
    setTriage(result);
  }

  function useSuggestedCategory() {
    if (!suggestion) return;
    setChoice(suggestion.category);
    setChoiceRevision(value => value + 1);
    chooseMode("quick");
    document.getElementById("lp4-tab-quick")?.focus();
  }

  // Only confirmed selections travel in the CTA. Missing location is allowed
  // for assistance (the existing wizard can suggest or let the visitor correct it).
  function helpContext(placement: "lp4-hero" | "lp4-console-busca" | "lp4-console-sintoma"): FreeHelpContext {
    const locality = city ? { city: city.name, uf: city.uf } : uf ? { uf } : {};
    if (mode === "symptom" && problem.trim()) {
      const example = !triage && catalogReady ? categories.find(item => item.slug === exampleCategory) : undefined;
      return { ...locality, initialProblem: problem.trim(),
        ...(suggestion ? {categorySlug: suggestion.category, service: suggestion.label} : example ? {categorySlug: example.slug, service: example.label} : {}),
        draftScope: "portal-lp4-sintoma", placement };
    }
    const confirmed = mode === "quick" && selected && selected.especialidade !== ALL && catalogReady ? selected : null;
    const confirmedLabel = confirmed ? choices.find(item => item.value === choice)?.label : undefined;
    return { ...locality, ...(confirmed ? {
        categorySlug: confirmed.especialidade,
        ...(confirmed.servico ? {serviceSlug: confirmed.servico} : {}),
        ...(confirmedLabel ? {service: confirmedLabel} : {}),
      } : {}),
      ...(mode === "quick" && modality ? {serviceModality: modality} : {}),
      draftScope: "portal-lp4-geral", placement };
  }

  useImperativeHandle(helpRef, () => ({ open: () => openFreeHelp(helpContext("lp4-hero")) }));

  function submit(preview = false) {
    if (!ready) return;
    if (mode === "symptom") {
      if (!problem.trim()) {
        setError("Descreva brevemente o que está acontecendo.");
        document.getElementById("lp4-problem")?.focus();
        return;
      }
      setError("");
      openFreeHelp(helpContext("lp4-console-sintoma"));
      return;
    }
    if (!uf || !city) {
      setError("Confirme o estado e um município da lista antes de continuar.");
      document.getElementById(!uf ? "lp4-search-uf" : "lp4-search-city")?.focus();
      return;
    }
    if (!selected) {
      setError("Confirme um serviço ou especialidade da lista, ou selecione todas.");
      document.getElementById("lp4-search-service")?.focus();
      return;
    }
    setError("");
    if (preview && onPreview) {
      onPreview({
        filters: { ...selected, cidade: city.name, uf: city.uf, bairro: "", regiao: "", prioridade: "regiao", pagina: 1, modalidade: modality },
        serviceLabel: choices.find(item => item.value === choice)?.label ?? "Todas as especialidades",
      });
      return;
    }
    void navigate({ to: "/tecnicos", search: { ...selected, cidade: city.name, uf: city.uf,
      bairro: "", regiao: "", prioridade: "regiao", pagina: 1, ...(modality ? { modalidade: modality } : {}) } });
  }

  return <section className="lp4-console lp4-search-console" id="lp4-busca" aria-labelledby="lp4-console-title">
    <div className="lp4-console-heading"><span>CONSOLE DE DESCOBERTA</span><span className="lp4-console-index" aria-hidden="true">01 / EUT</span></div>
    <h2 id="lp4-console-title" className="lp4-console-title">Encontre a solução certa.</h2>
    <p className="lp4-console-intro">Escolha como começar. Você poderá revisar tudo antes de solicitar atendimento.</p>
    <div className="lp4-search-tabs" role="tablist" aria-label="Forma de descoberta">
      <button type="button" id="lp4-tab-quick" role="tab" aria-selected={mode === "quick"} aria-controls="lp4-panel-quick"
        tabIndex={mode === "quick" ? 0 : -1} onKeyDown={onTabKey} onClick={() => chooseMode("quick")}><Search size={16} aria-hidden="true" /> Busca rápida</button>
      <button type="button" id="lp4-tab-symptom" role="tab" aria-selected={mode === "symptom"} aria-controls="lp4-panel-symptom"
        tabIndex={mode === "symptom" ? 0 : -1} onKeyDown={onTabKey} onClick={() => chooseMode("symptom")}><Stethoscope size={16} aria-hidden="true" /> Descrever sintoma</button>
    </div>
    <form className="lp4-search-form" onSubmit={event => { event.preventDefault(); submit(); }}>
      <div id="lp4-panel-quick" role="tabpanel" aria-labelledby="lp4-tab-quick" hidden={mode !== "quick"}>
        {mode === "quick" && <>
          <label htmlFor="lp4-search-service">Serviço ou especialidade</label>
          <SearchableChoice key={choiceRevision} id="lp4-search-service" value={choice} options={[{value: ALL, label: "Todas as especialidades"}, ...choices]}
            className={INPUT} placeholder="Ex.: redes, notebook, impressora" onChange={value => { setChoice(value); setError(""); }} />
          {(categoriesLoading || servicesLoading) && <p role="status" className="lp4-field-note">Carregando o catálogo…</p>}
          {(categoriesError || servicesError) && <p role="status" className="lp4-field-note">Parte do catálogo está indisponível. Consulte todas as especialidades ou tente novamente mais tarde.</p>}
        </>}
      </div>
      <div id="lp4-panel-symptom" role="tabpanel" aria-labelledby="lp4-tab-symptom" hidden={mode !== "symptom"}>
        {mode === "symptom" && <>
          <label htmlFor="lp4-problem">O que está acontecendo?</label>
          <textarea id="lp4-problem" className="lp4-search-input lp4-problem" rows={3} maxLength={LP4_TRIAGE_MAX} value={problem}
            onChange={event => { setProblem(event.target.value); setTriage(null); setExampleCategory(""); setExampleNotice(""); setError(""); }} placeholder="Ex.: meu notebook não liga" />
          {exampleNotice && <p role="status" className="lp4-field-note">{exampleNotice}</p>}
          <p className="lp4-field-note">Não informe senhas, telefones ou endereço completo. A análise ocorre neste dispositivo; a descrição segue somente para o atendimento que você abrir.</p>
          <button type="button" className="lp4-triage-trigger" onClick={analyzeProblem} disabled={!ready}>
            <Stethoscope size={16} aria-hidden="true" /> Analisar sintoma
          </button>
          {triage && <div className="lp4-triage-result">
            <div role="status">
              <p className="lp4-triage-kicker">Orientação inicial · análise local</p>
              {suggestion ? <>
                <p className="lp4-triage-category">{suggestion.label}</p>
                <p>Categoria sugerida pelas palavras do problema. {suggestion.guidance}</p>
                <p className="lp4-field-note">Não é diagnóstico nem disponibilidade confirmada. A modalidade não será aplicada automaticamente.</p>
              </> : <p>{triageUnavailable
                ? "Catálogo indisponível para confirmar a sugestão. Você ainda pode continuar com o atendimento ou consultar o diretório."
                : "Não foi possível identificar uma especialidade ativa com segurança. Continue com o atendimento ou escolha uma categoria na busca rápida."}</p>}
            </div>
            {suggestion && <div className="lp4-triage-actions">
              <button type="button" className="lp4-search-text-button" onClick={useSuggestedCategory}>Usar categoria na busca <ArrowRight size={15} aria-hidden="true" /></button>
              {relatedGuide && <Link to="/servicos/$categoria" params={{categoria: relatedGuide.category.slug}} className="lp4-triage-guide" target="_blank" rel="noopener noreferrer"><BookOpenText size={16} aria-hidden="true" /><span>Guia da especialidade: {relatedGuide.guide.title} (nova aba)</span></Link>}
              <a href="#lp4-custos">Entender os custos do atendimento</a>
              <button type="button" className="lp4-search-text-button" onClick={() => { setTriage(null); setExampleCategory(""); document.getElementById("lp4-problem")?.focus(); }}>Descartar sugestão</button>
            </div>}
          </div>}
        </>}
      </div>
      <div className="lp4-search-location">
        <div>
          <label htmlFor="lp4-search-uf">Estado (UF)</label>
          <SearchableChoice id="lp4-search-uf" value={uf} options={stateOptions} onChange={changeUf} className={INPUT} placeholder="Selecione" />
        </div>
        <div>
          <label htmlFor="lp4-search-city">Município</label>
          {uf ? <SearchableChoice key={uf} id="lp4-search-city" value={cityId}
            options={cities.map(item => ({ value: String(item.id), label: `${item.name}/${item.uf}`, displayLabel: item.name, keywords: item.name }))}
            className={INPUT} placeholder={cityLoading ? "Carregando…" : "Digite a cidade"} onChange={value => { setCityId(value); setError(""); }} />
            : <input className={INPUT} id="lp4-search-city" disabled placeholder="Escolha a UF" />}
        </div>
      </div>
      {cityLoading && <p role="status" className="lp4-field-note">Carregando municípios oficiais…</p>}
      {cityError && <div role="alert" className="lp4-field-note">Lista de municípios indisponível. <button type="button" className="lp4-search-text-button" onClick={retry}>Tentar novamente</button></div>}
      {uf && !cityLoading && !cityError && cities.length === 0 && <p role="status" className="lp4-field-note">A lista está vazia. Consulte o diretório nacional ou tente outra UF.</p>}
      {city && <p className="lp4-location-confirmed"><MapPin size={15} aria-hidden="true" /> Município selecionado: <strong>{city.name}/{city.uf}</strong></p>}
      {mode === "quick" && <div className="lp4-search-modality">
        <label htmlFor="lp4-search-modality">Modalidade de atendimento (opcional)</label>
        <select id="lp4-search-modality" className={INPUT} value={modality} onChange={event => {
          const value = event.target.value; setModality(isServiceModality(value) ? value : ""); setError("");
        }}>
          <option value="">Todas as modalidades</option>
          {SERVICE_MODALITIES.map(item => <option key={item.code} value={item.code}>{item.code === "bench" ? "Reparo em bancada (logística a combinar)" : item.label}</option>)}
        </select>
        {modality && <p className="lp4-field-note">Somente profissionais que declararam esta modalidade; confirme disponibilidade e logística.</p>}
      </div>}
      {error && <p role="alert" className="lp4-search-error">{error}</p>}
      <button className="lp4-primary lp4-search-submit" type="submit" disabled={!ready}
        aria-haspopup={mode === "symptom" ? "dialog" : undefined}>
        {mode === "quick" ? <><Search size={19} aria-hidden="true" /> Encontrar agora</> : suggestion ? "Continuar com sugestão" : "Continuar com atendimento"}<ArrowRight size={18} aria-hidden="true" />
      </button>
      {mode === "quick" && onPreview && <button type="button" className="lp4-preview-trigger" disabled={!ready}
        onClick={() => submit(true)}>Ver prévia regional <ArrowRight size={16} aria-hidden="true" /></button>}
      {mode === "quick" && <button type="button" className="lp4-search-text-button lp4-help-entry" disabled={!ready}
        aria-haspopup="dialog" onClick={() => openFreeHelp(helpContext("lp4-console-busca"))}>Pedir ajuda com a busca</button>}
      {mode === "symptom" && !city && <p className="lp4-field-note">Pode continuar sem município confirmado; confira a região no atendimento.</p>}
    </form>
    <div className="lp4-search-alternatives">
      <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: "", prioridade: "nacional" }}>Diretório nacional</Link>
      <Link to="/guias"><BookOpenText size={15} aria-hidden="true" /> Guias técnicos</Link>
    </div>
  </section>;
}
