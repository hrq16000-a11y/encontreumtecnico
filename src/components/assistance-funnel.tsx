import { normalizeAssistanceAttribution } from "@/lib/assistance-attribution";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, Headset, MapPin, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useServiceLocality } from "@/hooks/use-service-locality";
import { rememberServiceLocality } from "@/lib/service-locality";
import { UnifiedMunicipalityChoice } from "@/components/unified-municipality-choice";
import { buildAssistanceLead, isValidAssistanceEmail, normalizeAssistanceContact, normalizeAssistanceWhatsApp, type AssistanceMode } from "@/lib/assistance-intent";
import { buildSavedLeadWhatsAppUrl, openSavedLeadWhatsApp, type SavedAssistanceLead } from "@/lib/assistance-whatsapp";
import { declaredTriageRows } from "@/lib/triage-declared-details";
import { useActiveCategories } from "@/hooks/use-active-categories";
import { useActiveServices } from "@/hooks/use-active-services";
import { assistanceDirectoryFilters } from "@/lib/assistance-directory-filters";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import type { ChoiceOption } from "@/lib/searchable-options";
import { useMunicipalities, normalizedCityText } from "@/hooks/use-municipalities";
import { SERVICE_MODALITIES } from "@/lib/service-modality-contract";
import { CustomerLocationButton } from "@/components/customer-location-button";
import { placeKey } from "@/lib/location-labels";
import type { FreeHelpContext } from "@/lib/free-search-help";
import { assistanceDraftOrigin, matchingAssistanceDraft, clearAssistanceDraft, readAssistanceDraft, saveAssistanceDraft, type AssistanceDraft } from "@/lib/assistance-draft";

const input = "mt-1 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const services = ["Computadores e notebooks", "Redes e Wi-Fi", "CFTV e segurança", "Impressoras", "Sistemas e software", "Climatização", "Automação", "Comunicações e telefonia", "Outro serviço"];
const timeChoices = ["Hoje / urgente", "Amanhã", "Nos próximos dias", "Sem urgência", "A combinar"].map(value => ({ value, label: value }));


export function AssistanceFunnel({ context, onClose }: { context: FreeHelpContext; onClose: () => void }) {
  const { categories, loading: categoriesLoading } = useActiveCategories();
  const { services: activeServices, loading: servicesLoading } = useActiveServices();
  const navigate = useNavigate();
  const fieldId = useId();
  const { area: suggested, loading: regionalLoading } = useServiceLocality();
  // Resume only the draft keyed to this intent (portal, category, technician or legacy general).
  const draftScope = context.draftScope ?? context.technicianId;
  // The LP4 pilot keeps its own review presentation and initial focus.
  // Protocol protection is shared by every entry point to this funnel.
  const lp4Intake = context.draftScope === "portal-lp4-geral" || context.draftScope === "portal-lp4-sintoma";
  const preparedTriage = context.triagePrepared === true;
  const [restored] = useState(() => matchingAssistanceDraft(readAssistanceDraft(draftScope), context));
  const [attribution] = useState(() => normalizeAssistanceAttribution(restored?.attribution ?? context.attribution ?? {sourcePath: context.sourcePath, placement: context.placement}));
  const [origin] = useState(() => assistanceDraftOrigin(context));
  const [mode, setMode] = useState<AssistanceMode | null>(restored?.mode ?? context.mode ?? (preparedTriage ? "managed" : null));
  const [step, setStep] = useState(restored?.step ?? (preparedTriage ? 2 : context.mode ? 1 : 0));
  // Only the prepared official Home requests automatic handoff; legacy and LP flows keep their explicit receipt link.
  const directHandoff = preparedTriage && context.draftScope === "portal-home-sintoma" && mode === "managed";
  const ReviewContainer = directHandoff ? "fieldset" : "div";
  const [name, setName] = useState(restored?.name ?? "");
  const [email, setEmail] = useState(restored?.email ?? "");
  const [whatsapp, setWhatsapp] = useState(restored?.whatsapp ?? "");
  const [showEmail, setShowEmail] = useState(Boolean(restored?.email));
  const [requestId] = useState(() => restored?.requestId ?? globalThis.crypto.randomUUID());
  const [service, setService] = useState(restored?.service || context.service || "");
  // An empty restored draft may have been saved before the active catalogue loaded.
  const serviceEdited = useRef(Boolean(restored?.service || context.service));
  useEffect(() => {
    if (serviceEdited.current || service || categoriesLoading || (context.serviceSlug && servicesLoading)) return;
    const category = categories.find(item => item.slug === context.categorySlug);
    const specific = activeServices.find(item => item.slug === context.serviceSlug &&
      categories.some(parent => parent.slug === item.category_slug) &&
      (!context.categorySlug || context.categorySlug === item.category_slug));
    const label = specific?.label ?? category?.label;
    if (label) setService(label);
  }, [context.categorySlug, context.serviceSlug, categories, activeServices, service, categoriesLoading, servicesLoading]);
  const [when, setWhen] = useState(restored?.when ?? (preparedTriage ? "A combinar" : "Nos próximos dias"));
  // Keep the established label contract; only show active catalogue entries
  // whose label resolves unambiguously using the existing directory validator.
  const catalogChoices = useMemo(() => {
    const serviceChoices: ChoiceOption[] = services.map(value => ({ value, label: value }));
    const addServiceChoice = (value: string, detail?: string) => {
      if (!serviceChoices.some(option => option.value === value)) serviceChoices.push({ value, label: value, ...(detail ? { detail } : {}) });
    };
    for (const category of categories) {
      if (assistanceDirectoryFilters(category.label, categories, activeServices).especialidade === category.slug) addServiceChoice(category.label);
    }
    for (const item of activeServices) {
      if (assistanceDirectoryFilters(item.label, categories, activeServices).servico === item.slug) {
        addServiceChoice(item.label, categories.find(category => category.slug === item.category_slug)?.label);
      }
    }
    return serviceChoices;
  }, [categories, activeServices]);
  const serviceChoices = service && !catalogChoices.some(option => option.value === service)
    ? [{ value: service, label: service, detail: "Serviço selecionado anteriormente" }, ...catalogChoices]
    : catalogChoices;
  const changeService = (value: string) => { serviceEdited.current = true; preserve({ service: value }); setService(value); };
  const genericIntent = context.draftScope?.endsWith("-geral");
  const initialProblem = restored ? restored.problem : context.initialProblem || "";
  const [problem, setProblem] = useState(genericIntent && initialProblem === context.initialProblem ? "" : initialProblem);
  const unchangedPreparedReport = preparedTriage && problem.trim() === (context.initialProblem ?? "").trim();
  const officialPreparedDetails = unchangedPreparedReport && context.draftScope === "portal-home-sintoma";
  const declaredDetails = useMemo(() => officialPreparedDetails && context.triageDossier ? declaredTriageRows(problem) : [],
    [officialPreparedDetails, context.triageDossier, problem]);
  const [city, setCity] = useState(restored?.city || (restored?.uf ? "" : context.city || ""));
  const [uf, setUf] = useState(restored?.city || restored?.uf ? restored.uf : context.uf || "");
  const [cityIbgeId, setCityIbgeId] = useState<number | null>(null);
  const [showLocationEditor, setShowLocationEditor] = useState(false);
  const locationToggleRef = useRef<HTMLButtonElement>(null);
  function closeLocationEditor() { setShowLocationEditor(false); requestAnimationFrame(() => locationToggleRef.current?.focus({preventScroll:true})); }
  const [locationSource, setLocationSource] = useState<"context" | "ip" | "gps" | "manual">(restored?.locationSource ?? (context.city && context.uf ? "context" : "manual"));
  const { cities, loading: citiesLoading, error: citiesError } = useMunicipalities(uf);
  const problemRef = useRef<HTMLTextAreaElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const submitLock = useRef(false);
  const mountedIntake = useRef(true);
  useEffect(() => { mountedIntake.current = true; return () => { mountedIntake.current = false; }; }, []);
  const ownsDraft = () => mountedIntake.current ||
    readAssistanceDraft(draftScope)?.requestId === requestId;
  const [uncertain, setUncertain] = useState(restored?.submissionUncertain === true);
  const [neighborhood, setNeighborhood] = useState(restored?.city || restored?.uf ? restored.neighborhood : context.neighborhood || "");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [savedWhatsAppLead, setSavedWhatsAppLead] = useState<SavedAssistanceLead | null>(null);
  const uncertainMessage = "Não foi possível confirmar a gravação anterior. Guarde o protocolo " + requestId + " e confira com a equipe antes de reenviar.";
  const [error, setError] = useState(restored?.submissionUncertain ? uncertainMessage : "");
  const recordedSteps = useRef(new Set<number>());
  const whatsappRecorded = useRef(false);
  function recordWhatsAppAttempt() {
    if (whatsappRecorded.current) return;
    whatsappRecorded.current = true;
    trackDiscoveryEvent("whatsapp_clicked", { record_kind: "contact_message" });
  }
  function trackStep(stepNumber: number) {
    if (recordedSteps.current.has(stepNumber)) return;
    recordedSteps.current.add(stepNumber);
    trackDiscoveryEvent("contact_funnel_step_completed", { step: stepNumber });
  }
  const cityEdited = useRef(Boolean(restored?.locationEdited || restored?.city || restored?.uf || context.city || context.uf));
  const latestDraft = useRef<AssistanceDraft>({ origin, attribution, mode, step, name, email, whatsapp, requestId, submissionUncertain: uncertain || submitLock.current, service, when, problem, city, uf, neighborhood, locationSource, locationEdited: cityEdited.current });
  latestDraft.current = { origin, attribution, mode, step, name, email, whatsapp, requestId, submissionUncertain: uncertain || submitLock.current, service, when, problem, city, uf, neighborhood, locationSource, locationEdited: cityEdited.current };
  function preserve(patch: Partial<AssistanceDraft>) {
    if (!ownsDraft()) return;
    const current = !mountedIntake.current ? readAssistanceDraft(draftScope) : latestDraft.current;
    if (!current) return;
    latestDraft.current = { ...current, ...patch };
    if (context.draftScope) saveAssistanceDraft(context.draftScope, latestDraft.current);
    else saveAssistanceDraft(context.technicianId, latestDraft.current);
  }

  useEffect(() => {
    if (sent) return;
    // Persist after each committed edit: delaying until an idle timer can
    // discard the last characters when a user navigates immediately.
    const draft = { origin, attribution, mode, step, name, email, whatsapp, requestId, submissionUncertain: uncertain || submitLock.current, service, when, problem, city, uf, neighborhood, locationSource, locationEdited: cityEdited.current };
    if (context.draftScope) saveAssistanceDraft(context.draftScope, draft);
    else saveAssistanceDraft(context.technicianId, draft);
  }, [context.draftScope, context.technicianId, origin, attribution, mode, step, name, email, whatsapp, requestId, uncertain, service, when, problem, city, uf, neighborhood, locationSource, sent]);

  useEffect(() => {
    if (!suggested || cityEdited.current || city.trim() || uf.trim()) return;
    setCity(suggested.city);
    setUf(suggested.uf);
    setLocationSource(suggested.source);
    if (suggested.source !== "ip" && suggested.neighborhood) setNeighborhood(suggested.neighborhood);
  }, [suggested?.city, suggested?.uf, suggested?.source, city, uf]);

  useEffect(() => {
    if (!city || !uf || !cities.length) { setCityIbgeId(null); return; }
    const matches = cities.filter(item => item.uf === uf && normalizedCityText(item.name) === normalizedCityText(city));
    if (matches.length === 1 && matches[0]) { setCityIbgeId(matches[0].id); if (city !== matches[0].name) setCity(matches[0].name); }
    else setCityIbgeId(null);
  }, [city, uf, cities]);

  function updateArea(area: { city: string; uf: string; neighborhood: string }, source: "gps" | "manual", replaceNeighborhood = false) {
    cityEdited.current = true;
    const moved = placeKey(city) !== placeKey(area.city) || uf !== area.uf;
    setCity(area.city); setUf(area.uf); setCityIbgeId(null); setLocationSource(source);
    const nextNeighborhood = moved || replaceNeighborhood ? area.neighborhood : area.neighborhood || neighborhood;
    setNeighborhood(nextNeighborhood);
    if (area.city && area.uf) rememberServiceLocality({ ...area, neighborhood: nextNeighborhood, source });
    preserve({ city: area.city, uf: area.uf, locationSource: source, locationEdited: true, neighborhood: nextNeighborhood });
  }

  function nextStep() {
    setError("");
    if (!service.trim()) { setError("Selecione ou informe o tipo de serviço."); return; }
    if (problem.trim().length < 10) {
      setError("Descreva o problema com pelo menos 10 caracteres.");
      problemRef.current?.focus();
      return;
    }
    trackStep(2); preserve({step:2}); setStep(2);
  }

  async function finish() {
    if (!mode || submitLock.current || uncertain) return;
    setError("");
    if (name.trim().length < 2 || !normalizeAssistanceContact(email, whatsapp) || !consent) {
      setError("Informe seu nome, um WhatsApp válido com DDD ou um e-mail válido, e autorize o uso dos dados.");
      return;
    }
    const canonical = assistanceDirectoryFilters(service, categories, activeServices);
    const payload = buildAssistanceLead({
      // Only a catalogue-selected municipality can be recorded as a city.
      mode, name, email, whatsapp, service, when, problem, city: cityIbgeId ? city : "", uf,
      cityIbgeId, locationSource, attribution, categorySlug: canonical.especialidade === "Todas" ? undefined : canonical.especialidade,
      serviceSlug: canonical.servico, searchModality: context.serviceModality,
      neighborhood: cityIbgeId ? neighborhood : "",
      technicianId: context.technicianId, technicianName: context.technicianName,
      sourceGuide: context.guideSlug,
      triageDossier: unchangedPreparedReport ? context.triageDossier : undefined,
      includeDeclaredTriageDetails: officialPreparedDetails,
      modalityGuidance: unchangedPreparedReport ? context.modalityGuidance : undefined,
    });
    if (!payload) { setError("Confira o problema e o tipo de serviço."); return; }
    const lead = { id: requestId, ...payload };
    submitLock.current = true;
    preserve({ submissionUncertain: true });
    setSending(true);
    try {
      // Existing admin-only inbox. This does NOT create payment rights.
      const { error: requestError } = await supabase.from("contact_messages").insert(lead);
      if (requestError) throw requestError;
      trackStep(3);
      trackDiscoveryEvent("contact_funnel_completed");
      trackDiscoveryEvent("request_created", { record_kind: "contact_message" });
      setSavedWhatsAppLead(lead);
      if (ownsDraft()) {
        if (context.draftScope) clearAssistanceDraft(context.draftScope);
        else clearAssistanceDraft(context.technicianId);
      }
      setSent(true);
    } catch (failure) {
      const code = failure && typeof failure === "object" && "code" in failure && typeof failure.code === "string" ? failure.code : "";
      if (code === "23505") {
        preserve({submissionUncertain:true});
        setUncertain(true);
        setError("Este protocolo já existe. A equipe pode conferir o registro; não envie novamente: " + requestId);
      } else if (/^23[0-9A-Z]{3}$/.test(code) || code === "42501") {
        preserve({ submissionUncertain: false });
        setError("Não conseguimos registrar seu pedido. Nada foi cobrado. Confira os dados e tente novamente.");
      } else {
        preserve({submissionUncertain:true});
        setUncertain(true);
        setError("Não foi possível confirmar a gravação. Ela pode ter ocorrido. Guarde o protocolo " + requestId + " e confira com a equipe antes de reenviar.");
      }
      return;
    } finally {
      submitLock.current = false; setSending(false);
    }
    // Navigation is a separate, best-effort phase AFTER acknowledged persistence.
    // A late acknowledgement after closing the intake must not navigate the visitor.
    if (directHandoff && mountedIntake.current) {
      try {
        recordWhatsAppAttempt();
        openSavedLeadWhatsApp(lead);
      } catch {
        // Keep the saved receipt and manual link usable even if navigation fails.
        // Never interpret a navigation error as an ambiguous database INSERT.
      }
    }
  }

  function goToSearch() {
    const citySearch = cityIbgeId ? city.trim().slice(0, 80) : "";
    const ufSearch = uf.trim().toUpperCase().slice(0, 2);
    onClose();
    const filters = assistanceDirectoryFilters(service, categories, activeServices);
    void navigate({
      to: "/tecnicos",
      search: { ...filters, cidade: citySearch, uf: ufSearch,
        bairro: cityIbgeId ? neighborhood.trim().slice(0, 80) : "", regiao: "",
        prioridade: citySearch && ufSearch ? "regiao" : "", ...(context.serviceModality ? { modalidade: context.serviceModality } : {}) },
    });
  }

  useEffect(() => {
    const scroll = contentRef.current?.closest<HTMLElement>("[data-assistance-scroll]");
    if (scroll) scroll.scrollTop = 0;
    if (previousStep.current !== step || lp4Intake) headingRef.current?.focus({preventScroll:true});
    previousStep.current = step;
  }, [step, sent, lp4Intake]);

  if (sent) return (
    <div ref={contentRef} className="p-4 sm:p-5" role="status">
      <CheckCircle2 className="h-9 w-9 text-primary" aria-hidden="true" />
      <h3 className="mt-2 text-lg font-extrabold text-foreground">Pedido registrado!</h3>
      <p className="mt-1 text-xs break-all text-muted-foreground">Protocolo: <strong>{requestId}</strong></p>
      <p className="mt-2 text-sm leading-5 text-muted-foreground">
        {mode === "managed"
          ? "Sua solicitação foi registrada no painel privado da equipe. Você pode continuar pelo WhatsApp; não há pagamento antecipado. O atendimento depende de disponibilidade e eventual serviço será combinado separadamente."
          : "Seu interesse no contato direto foi registrado. Ainda não houve cobrança ou liberação de telefone. A equipe poderá orientar os próximos passos."}
      </p>
      {savedWhatsAppLead && (
        <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <h4 className="font-bold text-foreground">Continue pelo WhatsApp da equipe</h4>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Pedido salvo no portal. Ao abrir a conversa, você compartilha os dados informados com o WhatsApp. Toque em Enviar no WhatsApp para encaminhar; abrir a conversa não confirma envio nem recebimento.
          </p>
          <a href={buildSavedLeadWhatsAppUrl(savedWhatsAppLead)}
            onClick={recordWhatsAppAttempt}
            target="_blank" rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-extrabold text-white hover:bg-emerald-800">
            Abrir WhatsApp com mensagem pronta →
          </a>
        </div>
      )}
      <button type="button" onClick={mode === "direct" ? goToSearch : onClose}
        className="mt-3 min-h-12 w-full rounded-xl bg-primary px-5 font-bold text-primary-foreground">
        {mode === "direct" ? "Ver técnicos na minha região" : "Concluir"}
      </button>
    </div>
  );

  return (
    <div ref={contentRef} className="p-4 sm:px-5 sm:py-4">
      <p className="text-xs font-bold uppercase tracking-widest text-primary">
        {preparedTriage ? "Dossiê preparado · falta confirmar seu contato" : `Atendimento guiado · Etapa ${step + 1} de 3`}
      </p>
      {!preparedTriage && <div aria-label="Progresso da solicitação" className="mt-2 flex gap-1.5">
        {[0, 1, 2].map(i => <span key={i} aria-hidden="true" className={"h-1.5 flex-1 rounded-full " + (i <= step ? "bg-primary" : "bg-muted")} />)}
      </div>}

      {step === 0 && (
        <div className="mt-3 space-y-2">
          <h3 ref={headingRef} tabIndex={-1} className="text-lg font-extrabold text-foreground">Como você prefere encontrar seu técnico?</h3>
          <p className="text-sm text-muted-foreground">Escolha a modalidade. Você poderá revisar tudo antes de enviar.</p>
          <button type="button" onClick={() => { trackStep(1); preserve({mode:"direct",step:1}); setMode("direct"); setStep(1); }}
            className="flex min-h-16 w-full items-start gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3 text-left transition-colors hover:bg-primary/10">
            <CreditCard className="mt-1 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
            <span><strong className="block text-base text-foreground">Quero o contato do técnico</strong>
              <span className="mt-1 block text-sm leading-5 text-muted-foreground">Solicite orientação para acessar o contato de um profissional. Cobrança e liberação automática estão pausadas; ninguém paga nesta etapa.</span>
            </span>
          </button>
          <button type="button" onClick={() => { trackStep(1); preserve({mode:"managed",step:1}); setMode("managed"); setStep(1); }}
            className="flex min-h-16 w-full items-start gap-3 rounded-2xl border border-primary/30 bg-card p-3 text-left transition-colors hover:bg-accent">
            <Headset className="mt-1 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
            <span><strong className="block text-base text-foreground">Quero ajuda da equipe</strong>
              <span className="mt-1 block text-sm leading-5 text-muted-foreground">Gestão assistida, sem custo antecipado. Conte o problema e quando precisa do atendimento; eventual serviço será orçado separadamente.</span>
            </span>
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="mt-3 space-y-3">
          <h3 ref={headingRef} tabIndex={-1} className="text-lg font-extrabold text-foreground">O que você precisa?</h3>
          <label className="block text-sm font-semibold text-foreground">Qual problema está acontecendo? <span className="text-destructive">(obrigatório)</span>
            <textarea ref={problemRef} aria-describedby={fieldId + "-problem-help"} required className={input} minLength={10} maxLength={1400} rows={2} value={problem}
              onChange={e => {preserve({problem:e.target.value});setProblem(e.target.value)}} placeholder="Ex.: O computador não conecta ao Wi-Fi." />
            <span id={fieldId + "-problem-help"} className="mt-1 block text-xs font-normal text-muted-foreground">Digite pelo menos 10 caracteres. {problem.trim().length}/1400 · não inclua senhas, CPF, cartão, telefone ou endereço completo.</span>
          </label>

          {context.technicianName && <p className="rounded-xl bg-primary/10 p-3 text-sm font-semibold text-primary">Profissional selecionado: {context.technicianName}. A equipe receberá sua preferência, sem compartilhar telefones privados.</p>}
          <div className="min-w-0">
            <label htmlFor={fieldId + "-service"} className="block text-sm font-semibold text-foreground">Tipo de serviço</label>
            <SearchableChoice id={fieldId + "-service"} className={input} value={service} options={serviceChoices}
              placeholder="Digite ou escolha o serviço" onChange={changeService}
              onCustom={changeService} customLabel="Usar outro serviço" />
          </div>
          <div className="min-w-0">
            <label htmlFor={fieldId + "-when"} className="block text-sm font-semibold text-foreground">Para quando?</label>
            <SearchableChoice id={fieldId + "-when"} className={input} value={when} options={timeChoices}
              clearOnEdit={false} onChange={value => { preserve({when:value}); setWhen(value); }} />
          </div>
          {context.serviceModality && <p className="text-xs text-muted-foreground">Preferência na busca: <strong>{SERVICE_MODALITIES.find(item => item.code === context.serviceModality)?.label}</strong>. Confirme a viabilidade com o profissional.</p>}
          <p className="rounded-xl bg-accent/60 p-3 text-xs text-muted-foreground"><MapPin className="mr-1 inline h-4 w-4" aria-hidden="true" />
            {city.trim() ? <>Região sugerida: <strong>{city}{uf ? "/" + uf : ""}</strong>. A localização será reaproveitada automaticamente.</> :
              <>A localização aproximada será usada quando disponível; não é obrigatório informar endereço.</>}
          </p>
          {(error || uncertain) && <p role="alert" className="text-sm text-destructive">{error || uncertainMessage}</p>}
          <div data-assistance-actions className="sticky bottom-0 z-10 flex gap-2 border-t border-border bg-card py-2">
            <button type="button" onClick={() => {setError(""); preserve({step:0});setStep(0)}} aria-label="Voltar à modalidade" className="min-h-12 rounded-xl border border-border px-4 text-sm font-semibold text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" disabled={!service.trim()} onClick={nextStep} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-50">
              Continuar <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <ReviewContainer {...(directHandoff ? { disabled: sending } : {})} className={directHandoff ? "mt-3 min-w-0 space-y-3 border-0 p-0" : "mt-3 space-y-3"}>
          <h3 ref={headingRef} tabIndex={-1} className="text-lg font-extrabold text-foreground">Onde podemos ajudar e como falar com você?</h3>
          {(lp4Intake || preparedTriage) && <details className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold break-words">
              {preparedTriage ? "Dossiê preparado · " + service : "Revisar pedido · " + service}
            </summary>
            {preparedTriage && context.triageDossier ? <>
              <p className="whitespace-pre-wrap break-words text-foreground">{context.triageDossier.summary}</p>
              {context.triageDossier.equipment && <p className="mt-1 text-muted-foreground">Equipamento: <strong>{context.triageDossier.equipment}</strong></p>}
              {declaredDetails.map(row => <p key={row.label} className="mt-1 break-words text-muted-foreground">{row.label}: <strong>{row.value}</strong></p>)}
              {context.triageDossier.symptoms.length > 0 && <p className="mt-1 text-muted-foreground">Sintomas: {context.triageDossier.symptoms.join(", ")}</p>}
              <p className="mt-1 text-muted-foreground">Urgência: {({urgent:"Declarada como urgente",tomorrow:"Amanhã",flexible:"Sem urgência",unknown:"A combinar"} as const)[context.triageDossier.urgency]}</p>
              {context.modalityGuidance && <p className="mt-1 text-muted-foreground">Modalidade: {context.modalityGuidance}</p>}
              <p className="mt-1 text-muted-foreground">{context.triageDossier.nextStep}</p>
              {problem.trim() !== (context.initialProblem ?? "").trim() && <p className="mt-2 text-xs text-muted-foreground">A descrição foi alterada. O dossiê inicial será desconsiderado e a equipe receberá o texto revisado.</p>}
            </> : <p className="whitespace-pre-wrap break-words text-muted-foreground">{problem}</p>}
            <p className="mt-1 text-xs text-muted-foreground">Prazo: {when}. {context.serviceModality && <>Preferência: {SERVICE_MODALITIES.find(item => item.code === context.serviceModality)?.label}. </>}Use Voltar ao problema para corrigir.</p>
          </details>}
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">Região do atendimento</p>
                <p className="mt-1 text-sm font-bold" role="status">{cityIbgeId ? city + "/" + uf : regionalLoading || citiesLoading ? "Identificando sua região…" : "Localidade ainda não confirmada"}</p>
                {cityIbgeId && neighborhood && <p className="text-xs font-medium text-foreground">Bairro: {neighborhood}</p>}
                {cityIbgeId && <p className="text-xs text-muted-foreground">{locationSource === "ip" ? "Sugerida pelo IP · aproximada" : locationSource === "gps" ? "Sugerida pelo dispositivo" : "Localidade informada"} · pode corrigir.</p>}
                {!cityIbgeId && city && !citiesLoading && <p className="text-xs text-muted-foreground">Município informado ou sugerido não confirmado: {city}/{uf}.</p>}
              </div>
              <button type="button" ref={locationToggleRef} aria-expanded={showLocationEditor} onClick={() => setShowLocationEditor(v => !v)}
                className="min-h-11 shrink-0 rounded-lg border border-input px-2 text-xs font-bold text-primary">
                {showLocationEditor ? "Ocultar edição" : cityIbgeId ? "Corrigir região" : "Corrigir localização"}
              </button>
            </div>
            {!cityIbgeId && !regionalLoading && !citiesLoading && (!city || citiesError || (cities.length > 0 && !cities.some(item => item.uf === uf && normalizedCityText(item.name) === normalizedCityText(city)))) && !showLocationEditor && <div className="mt-2"><CustomerLocationButton autoIfGranted={true} compact
              onLocated={area => updateArea(area, "gps")} /></div>}
            {showLocationEditor && <div className="mt-3 grid gap-3">
              <UnifiedMunicipalityChoice id={fieldId + "-city"} city={city} uf={uf}
                onChange={(name, state, id, bairro) => { updateArea({city:name,uf:state,neighborhood:bairro ?? ""}, "manual", bairro !== undefined); setCityIbgeId(id); closeLocationEditor(); }} />
              <CustomerLocationButton autoIfGranted={false} compact onLocated={area => { updateArea(area, "gps"); closeLocationEditor(); }} />
              <label className="block text-xs font-semibold">Bairro (opcional)
                <input className={input} value={neighborhood} maxLength={80} onChange={e => {
                  const value = e.target.value; preserve({neighborhood:value});setNeighborhood(value);
                  if (cityIbgeId) rememberServiceLocality({city,uf,neighborhood:value,source:"manual"});
                }} placeholder="Somente se necessário" autoComplete="address-level3" />
              </label>
            </div>}

          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-foreground">Seu nome
              <input className={input} required minLength={2} maxLength={100} value={name} onChange={e => {preserve({name:e.target.value});setName(e.target.value)}} autoComplete="name" />
            </label>
            <label className="block text-sm font-semibold text-foreground">WhatsApp (preferencial)
              <input className={input} required={!isValidAssistanceEmail(email)} type="tel" inputMode="tel" autoComplete="tel" maxLength={24} value={whatsapp}
                onChange={e => {preserve({whatsapp:e.target.value});setWhatsapp(e.target.value)}} placeholder="(DDD) 99999-9999" />
              {whatsapp.trim() && !normalizeAssistanceWhatsApp(whatsapp) && <span className="block text-xs text-destructive">Informe o número com DDD.</span>}
            </label>
            {!showEmail && !email && <button type="button" onClick={() => setShowEmail(true)}
              className="min-h-11 text-left text-sm font-semibold text-primary underline sm:col-span-2">Usar ou adicionar e-mail (opcional)</button>}
            {(showEmail || Boolean(email)) && <label className="block text-sm font-semibold text-foreground sm:col-span-2">E-mail para resposta (opcional com WhatsApp)
              <input className={input} aria-label="E-mail para resposta" required={!normalizeAssistanceWhatsApp(whatsapp)} type="email" maxLength={255} value={email} onChange={e => {preserve({email:e.target.value});setEmail(e.target.value)}} autoComplete="email" />
              {email.trim() && !isValidAssistanceEmail(email) && <span className="mt-1 block text-xs text-destructive">Confira o formato do e-mail.</span>}
              <span className="block text-xs font-normal text-muted-foreground">Você pode informar somente seu WhatsApp.</span>
            </label>}
          </div>
          <label className="flex items-start gap-2 text-xs leading-5 text-foreground">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 accent-primary" />
            Autorizo o portal a registrar os dados deste pedido, incluindo o contexto de origem, para acompanhar e responder ao atendimento, conforme a Política de Privacidade.
          </label>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            Nenhum telefone privado de técnico será liberado. Sem cobrança. Rascunho nesta aba por até 45 minutos; removido após confirmação.
          </p>
          {directHandoff && <p id={fieldId + "-whatsapp-handoff"} className="text-xs leading-5 text-muted-foreground">Ao continuar, primeiro registraremos o pedido. Após confirmação, abriremos nesta aba o WhatsApp da equipe com os dados informados e a mensagem pronta. Você decide se envia a mensagem; abrir a conversa não confirma envio ou recebimento.</p>}
          {(error || uncertain) && <p role="alert" className="text-sm text-destructive">{error || uncertainMessage}</p>}
          <div data-assistance-actions className="sticky bottom-0 z-10 flex gap-2 border-t border-border bg-card py-2">
            <button type="button" onClick={() => {setError(""); preserve({step:1});setStep(1)}} aria-label="Voltar ao problema" className="min-h-12 rounded-xl border border-border px-4 text-sm font-semibold text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" disabled={sending || uncertain || !consent || name.trim().length < 2 || !normalizeAssistanceContact(email, whatsapp)}
              aria-describedby={directHandoff ? fieldId + "-whatsapp-handoff" : undefined}
              onClick={() => void finish()} className="min-h-12 flex-1 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">
              {sending ? "Registrando pedido…" : directHandoff ? "Continuar pelo WhatsApp" : preparedTriage ? "Registrar pedido" : mode === "managed" ? "Solicitar gestão sem antecipação" : "Registrar interesse e continuar"}
            </button>
          </div>
        </ReviewContainer>
      )}
    </div>
  );
}

