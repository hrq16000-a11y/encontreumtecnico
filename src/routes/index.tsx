import { clearDirectoryTriageHandoff } from "@/lib/triage-draft";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, HandCoins, Eye, Scale, Camera, Laptop, Wifi, Printer, MapPin, Search, ArrowRight, MonitorCog, Truck, MessageSquareText, CircleHelp } from "lucide-react";
import logo from "@/assets/logo-encontreumtecnico.png.asset.json";
import heroImg from "@/assets/tecnico-cftv-instalacao.jpg";
import techImg from "@/assets/tecnica-informatica.jpg";
import { PageShell } from "../components/page-placeholder";
import { SponsoredPublicSlot } from "@/components/sponsored-public-slot";
import { AdSensePublicUnit } from "@/components/adsense-public-unit";
import { HomePublicProof } from "@/components/home-public-proof";
import { ProblemAssistant } from "../components/problem-assistant";
import { safeNeighborhood } from "@/lib/location-labels";
import { useServiceLocality } from "@/hooks/use-service-locality";
import { useMunicipalities, normalizedCityText } from "@/hooks/use-municipalities";
import { rememberServiceLocality, type ServiceLocality } from "@/lib/service-locality";
import { readUiTextDraft, saveUiTextDraft } from "@/lib/unsent-ui-draft";
import { SearchableChoice } from "@/components/ui/searchable-choice";
import { SearchMunicipalityChoice } from "@/components/search-municipality-choice";
import { useActiveCategories } from "@/hooks/use-active-categories";
import { useActiveServices } from "@/hooks/use-active-services";
import { discoveryChoices, rankDiscoverySuggestions, resolveDiscoveryChoice } from "@/lib/nearby-discovery";
import { ManualSearchGps, AutomaticSearchGps } from "@/components/manual-search-gps";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import * as Tabs from "@radix-ui/react-tabs";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FAQ } from "@/lib/faq";
import { openFreeHelp, portalHelpContext } from "@/lib/free-search-help";
import { HomeRegionalCounts } from "@/components/home-regional-counts";
import type { ServiceModality } from "@/lib/service-modality-contract";

const SITE = "https://www.encontreumtecnico.com.br";
const TITLE = "Encontre um Técnico — CFTV e informática em todo o Brasil";
const DESC = "Portal brasileiro que conecta clientes a técnicos de CFTV, informática, redes e impressoras com transparência: cadastro livre, sem cobrança ao profissional e sem leilão de preço.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE + "/" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:site_name", content: "Encontre um Técnico" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
    ],
    links: [{ rel: "canonical", href: SITE + "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "Encontre um Técnico",
              url: SITE,
              logo: new URL(logo.url, SITE).href,
              areaServed: "BR",
              description: DESC,
              slogan: "Precisou? Encontrou!",
            },
            {
              "@type": "WebSite",
              name: "Encontre um Técnico",
              url: SITE,
              inLanguage: "pt-BR",
              potentialAction: {
                "@type": "SearchAction",
                target: SITE + "/tecnicos?especialidade={especialidade}",
                "query-input": "required name=especialidade",
              },
            },
          ],
        }),
      },
    ],
  }),
  component: HomePage,
});

const TRUST = [
  { icon: Eye, title: "Cadastro livre", text: "Profissionais informam seus serviços; a plataforma não certifica a capacidade técnica." },
  { icon: HandCoins, title: "Sem custo para o profissional", text: "O técnico não paga para estar na rede nem por contato." },
  { icon: Eye, title: "Transparência", text: "Especialidades, cidade e status claros em cada perfil." },
  { icon: Scale, title: "Valorização do técnico", text: "Sem leilão de preço: o profissional define seu trabalho." },
];

const CHIPS = [
  { i: Camera, t: "CFTV", value: "cftv" },
  { i: Laptop, t: "Informática", value: "computadores" },
  { i: Wifi, t: "Redes", value: "redes" },
  { i: Printer, t: "Impressoras", value: "impressoras" },
];


/** Artworks already versioned in the portal. Keep the two existing Home photos. */
const HOME_VISUALS = [
  { slug: "cftv", title: "Câmeras e segurança", subtitle: "Planeje a instalação de câmeras e gravadores.",
    src: "/guias/cftv-planejamento-ilustrado.svg", alt: "Ilustração de câmeras e gravador de segurança em uma casa." },
  { slug: "computadores", title: "Computadores e notebooks", subtitle: "Encontre ajuda para diagnóstico e manutenção.",
    src: "/guias/computador-diagnostico-ilustrado.svg", alt: "Ilustração de uma bancada de diagnóstico com notebook e ferramentas." },
  { slug: "redes", title: "Wi-Fi e redes", subtitle: "Confira soluções para conexão e cobertura de sinal.",
    src: "/guias/wifi-instabilidade-cobertura-ilustrado.svg", alt: "Ilustração de uma casa com roteador e cobertura Wi-Fi nos ambientes." },
  { slug: "impressoras", title: "Impressoras", subtitle: "Resolva problemas de conexão, fila e impressão.",
    src: "/guias/impressora-offline-fila-ilustrado.svg", alt: "Ilustração de uma impressora com fila de impressão e conectividade." },
] as const;

const HOME_MODALITIES: readonly { code: ServiceModality; icon: typeof Laptop; title: string; description: string }[] = [
  { code: "onsite", icon: MonitorCog, title: "No seu endereço", description: "Instalações, manutenção e diagnóstico presencial no local do cliente." },
  { code: "pickup_delivery", icon: Truck, title: "Coleta, reparo e entrega", description: "Retirada do equipamento para avaliação e reparo em bancada, com entrega combinada." },
  { code: "remote", icon: Laptop, title: "Suporte remoto", description: "Orientação e configuração à distância, quando tecnicamente viáveis e houver conexão adequada." },
];

function HomePage() {
  const navigate = useNavigate();
  const { categories, loading: categoriesLoading, error: categoriesError } = useActiveCategories();
  // Initial SSR and client render agree; the saved search is loaded only
  // after hydration, while the empty form stays hidden from the visitor.
  const { services, loading: servicesLoading } = useActiveServices();
  const choices = discoveryChoices(categories, services);
  const [specialty, setSpecialty] = useState("");
  const [searchMode, setSearchMode] = useState("symptom");
  const [locationOpen, setLocationOpen] = useState(false);
  const locationToggleRef = useRef<HTMLButtonElement>(null);
  function closeLocationEditor() { setLocationOpen(false); requestAnimationFrame(() => locationToggleRef.current?.focus({preventScroll:true})); }
  const [searchError, setSearchError] = useState("");
  const [city, setCity] = useState("");
  const [locationUf, setLocationUf] = useState("");
  const [locationNeighborhood, setLocationNeighborhood] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const cityEditedByUser = useRef(false);
  const [locationSource, setLocationSource] = useState<"manual" | "ip" | "gps" | "">("");
  useEffect(() => {
    const saved = readUiTextDraft("home");
    if (saved) {
      setSpecialty(saved["specialty"] ?? "");
      setCity(saved["city"] ?? "");
      setLocationUf(saved["uf"] ?? "");
      setLocationNeighborhood(safeNeighborhood(saved["neighborhood"] ?? "", saved["city"] ?? ""));
      const source = saved["source"];
      setLocationSource(source === "ip" || source === "gps" ? source : saved["city"] || saved["uf"] ? "manual" : "");
      cityEditedByUser.current = Boolean(saved["city"] && saved["uf"] && source !== "ip");
    }
    setDraftReady(true);
  }, []);
  useEffect(() => {
    if (!draftReady) return;
    saveUiTextDraft("home", { specialty, city, uf: locationUf, neighborhood: locationNeighborhood, source: locationSource });
  }, [draftReady, specialty, city, locationUf, locationNeighborhood, locationSource]);
  const { area: suggestedRegion, loading: locating } = useServiceLocality();
  const { cities: detectedMunicipalities, loading: validating, error: validationError } = useMunicipalities(suggestedRegion?.uf ?? "");
  useEffect(() => {
    if (!draftReady || !suggestedRegion) return;
    const match = detectedMunicipalities.find(item =>
      item.uf === suggestedRegion.uf && normalizedCityText(item.name) === normalizedCityText(suggestedRegion.city));
    if (!match || (suggestedRegion.source === "ip" && cityEditedByUser.current)) return;
    setLocationSource(suggestedRegion.source);
    setCity(match.name);
    setLocationUf(match.uf);
    setLocationNeighborhood(suggestedRegion.source === "ip" ? "" : safeNeighborhood(suggestedRegion.neighborhood, match.name));
  }, [draftReady, suggestedRegion, detectedMunicipalities]);

  function applyLocality(area: ServiceLocality) {
    cityEditedByUser.current = true;
    rememberServiceLocality(area);
    setLocationSource(area.source); setCity(area.city); setLocationUf(area.uf);
    setLocationNeighborhood(safeNeighborhood(area.neighborhood, area.city));
    setSearchError("");
    saveUiTextDraft("home", { specialty, city:area.city, uf:area.uf, neighborhood:area.neighborhood, source:area.source });
  }
  const awaitingMunicipality = Boolean(suggestedRegion && !detectedMunicipalities.length && !validationError);
  const locationPending = !draftReady || locating || validating || awaitingMunicipality;


  return (
    <PageShell>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-navy via-[#124b76] to-brand-navy px-4 pb-8 pt-6 sm:py-14 lg:py-16">
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.22fr_0.78fr] lg:gap-12">
          <div className="min-w-0">
            <p className="flex items-center gap-3 text-xs font-semibold tracking-wide text-brand-glow">
              <span aria-hidden="true" className="h-px w-6 shrink-0 bg-brand-glow" />
              <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> Portal de serviços técnicos · encontre pela sua região
            </p>
            <h1 className="mt-3 text-[1.9rem] font-extrabold leading-[1.15] tracking-tight text-white sm:mt-4 sm:text-5xl sm:leading-[1.1]">
              Precisou? <span className="text-brand-glow sm:block">Encontrou!</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:mt-4 sm:text-base">
              Conte o que aconteceu ou escolha uma especialidade. Encontre profissionais da sua região e combine o serviço diretamente.
            </p>
            <div className="mt-4 sm:mt-6" id="busca-home">
              <Tabs.Root value={searchMode} onValueChange={setSearchMode}>
                <Tabs.List aria-label="Como deseja buscar?" className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-white/20 bg-white/10 p-1">
                  <Tabs.Trigger value="symptom" className="flex min-h-12 items-center justify-center gap-2 rounded-lg px-2 text-center text-sm font-semibold text-white data-[state=active]:bg-card data-[state=active]:text-card-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" /> Descrever problema
                  </Tabs.Trigger>
                  <Tabs.Trigger value="specialty" className="flex min-h-12 items-center justify-center gap-2 rounded-lg px-2 text-center text-sm font-semibold text-white data-[state=active]:bg-card data-[state=active]:text-card-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    <Search className="h-4 w-4 shrink-0" aria-hidden="true" /> Buscar especialidade
                  </Tabs.Trigger>
                </Tabs.List>
                <Tabs.Content value="symptom" forceMount hidden={searchMode !== "symptom"} className="data-[state=inactive]:hidden [&_button[type=submit]]:min-h-12 [&_button[type=submit]]:w-full [&_textarea]:text-base [&_textarea]:min-h-28">
                  <ProblemAssistant categories={categories} services={services} catalogLoading={categoriesLoading || servicesLoading}
                    homeArea={locationSource ? { city, uf: locationUf, neighborhood: locationNeighborhood, source: locationSource } : undefined} />
                </Tabs.Content>
                <Tabs.Content value="specialty" forceMount hidden={searchMode !== "specialty"} className="data-[state=inactive]:hidden">
                  {!draftReady ? (
                    <div role="status" aria-live="polite" aria-busy="true" className="rounded-xl bg-card px-4 py-3 text-sm text-muted-foreground">
                      Recuperando sua busca…
                      <Link to="/tecnicos" onClick={clearDirectoryTriageHandoff} search={{ especialidade: "Todas", cidade: "", regiao: "" }} className="ml-2 font-semibold text-primary underline underline-offset-4">Abrir diretório de técnicos</Link>
                    </div>
                  ) : (
                <form className="grid gap-3" onSubmit={(e) => {
                    e.preventDefault();
                    const typed = (e.currentTarget.elements.namedItem("busca-especialidade") as HTMLInputElement | null)?.value ?? "";
                    const selection = resolveDiscoveryChoice(choices, typed, specialty, categories, services);
                    if (!selection) { setSearchError("Selecione um serviço ou especialidade da lista."); return; }
                    if (locationPending && !city) { setSearchError("Identificando automaticamente seus arredores. Aguarde um instante."); return; }
                    setSearchError("");
                    clearDirectoryTriageHandoff();
                    trackDiscoveryEvent("search_started", {
                      has_specialty: selection.especialidade !== "Todas",
                      has_city: Boolean(city.trim()),
                    });
                    void navigate({ to: "/tecnicos", search: { ...selection, cidade: city.trim(), regiao: "",
                      uf: locationUf, bairro: locationNeighborhood, prioridade: locationUf ? "regiao" : "" } });
                  }}>
                  <label className="text-sm font-bold text-white" htmlFor="busca-especialidade">Serviço ou especialidade</label>
                  <div className="flex flex-col gap-2 rounded-2xl bg-card p-2 shadow-soft sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <SearchableChoice id="busca-especialidade" value={specialty} options={choices}
                        rankOptions={(options, query) => rankDiscoverySuggestions(options, query, categories, services)}
                        onChange={(value) => { if (value) trackDiscoveryEvent("specialty_confirmed"); setSearchError(""); saveUiTextDraft("home", { specialty:value, city, uf:locationUf, neighborhood:locationNeighborhood, source:locationSource }); setSpecialty(value); }}
                        placeholder="Ex.: manutenção de notebooks"
                        className="h-12 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring" />
                    </div>
                    <button type="submit" data-eut-home-motion="action" className="group flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none">
                      <span data-eut-home-motion-content="" className="inline-flex items-center justify-center gap-2"><Search className="h-4 w-4" aria-hidden="true" /> Encontrar agora</span>
                    </button>
                  </div>
                  {(categoriesLoading || servicesLoading) && <p role="status" className="text-xs text-white/80">Carregando serviços…</p>}
                  {categoriesError && <p role="alert" className="text-xs text-white/90">Especialidades indisponíveis; consulte o diretório por cidade.</p>}
                  {searchError && <p role="alert" className="rounded-lg bg-card px-3 py-2 text-sm font-medium text-foreground">{searchError}</p>}
                  <div role="group" aria-label="Sugestões de especialidades" className="flex flex-wrap items-center gap-2">
                    {CHIPS.filter(({value}) => categories.some(category => category.slug === value)).map(({ i: I, t, value }) => (
                      <button key={t} type="button" aria-pressed={specialty === value}
                        onClick={() => { saveUiTextDraft("home", { specialty:value, city, uf:locationUf, neighborhood:locationNeighborhood, source:locationSource }); setSpecialty(value); }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition-colors duration-150 hover:border-white aria-pressed:bg-white/25 focus-visible:outline-2 focus-visible:outline-white motion-reduce:transition-none">
                        <I className="h-4 w-4 text-brand-glow" aria-hidden="true" /> {t}
                      </button>
                    ))}
                  </div>
                </form>
                  )}
                </Tabs.Content>
              </Tabs.Root>
              <div className="mt-3 grid gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-white/90">
                    <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-brand-glow" aria-hidden="true" />
                      {city && locationUf ? <>Perto de <strong>{city}/{locationUf}</strong>{locationNeighborhood ? " · " + locationNeighborhood : ""}{locationSource === "ip" ? " · região aproximada" : locationSource === "gps" ? " · região sugerida" : ""}</> : locationPending ? "Identificando sua região…" : "Região ainda não detectada"}
                    </span>
                    <button type="button" ref={locationToggleRef} aria-expanded={locationOpen} aria-controls="localidade-busca-home"
                      onClick={() => setLocationOpen(value => !value)} className="min-h-11 rounded px-2 font-semibold text-brand-glow underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">
                      {locationOpen ? "Fechar localização" : city ? "Alterar localização" : "Corrigir localização"}
                    </button>
                  </div>
                  <div id="localidade-busca-home" hidden={!locationOpen}>
                    {locationOpen && <div className="grid gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground">
                      <SearchMunicipalityChoice unified id="busca-cidade" uf={locationUf} city={city}
                        onChange={(cidade, uf, _id, bairro = "") => { trackDiscoveryEvent("location_selected"); applyLocality({ city:cidade, uf, neighborhood:bairro, source:"manual" }); closeLocationEditor(); }} />
                      <ManualSearchGps onLocated={area => { applyLocality({...area, source:"gps"}); closeLocationEditor(); }} />
                    </div>}
                  </div>
                  {!city && !locationPending && !locationOpen && <div className="rounded-xl bg-card p-3 text-card-foreground">
                    <AutomaticSearchGps onLocated={area => applyLocality({...area, source:"gps"})} />
                  </div>}
                <p className="text-xs leading-relaxed text-white/80">A busca prioriza sua região automaticamente. Não inclua endereço completo, senhas ou documentos na descrição.</p>
                <nav aria-label="Outros caminhos de descoberta" className="flex flex-wrap items-center gap-x-4 gap-y-0">
                  <Link to="/tecnicos" onClick={clearDirectoryTriageHandoff} search={{ especialidade: "Todas", cidade: "", regiao: "", prioridade: "nacional" }} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-glow underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">Consultar o diretório nacional</Link>
                  <Link to="/guias" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-glow underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">Guias técnicos <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                </nav>
              </div>
            </div>
            <p className="mt-5 flex flex-wrap items-center gap-x-2 text-sm text-white/80">
              É técnico? <Link to="/cadastro" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-glow underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Cadastre-se gratuitamente <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </p>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-2 sm:p-3">
            <img src={heroImg} alt="Técnico instalando câmera de segurança na fachada de uma casa" width={1280} height={1024} className="aspect-[5/4] w-full rounded-[18px] object-cover" />
            <figcaption className="flex items-center gap-3 px-3 py-4 text-white">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-brand-glow"><MapPin className="h-5 w-5" aria-hidden="true" /></span>
              <span className="min-w-0 text-sm"><span className="block font-semibold">Técnicos perto de você</span><span className="block text-white/75">Busque por cidade ou região</span></span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section aria-labelledby="home-visual-servicos" className="border-b border-border bg-background px-4 py-10 sm:py-14">
        <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary"><span aria-hidden="true" className="eut-home-scroll-mark h-0.5 w-6 shrink-0 rounded-full bg-primary" />Explore por área</p>
            <h2 id="home-visual-servicos" className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">Especialidades técnicas</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Escolha uma área e encontre profissionais por serviço e localidade.
            </p>
          </div>
          <Link to="/servicos" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary/30 px-4 text-sm font-semibold text-primary hover:bg-accent">
            Ver todos os serviços <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {HOME_VISUALS.map((item, index) => {
            const active = categories.some(category => category.slug === item.slug);
            if (!active && !categoriesLoading && !categoriesError) return null;
            return (
            <li key={item.slug} className={index === 0 || index === 3 ? "lg:col-span-4" : "lg:col-span-2"}>
              <Link to={active ? "/tecnicos" : "/servicos"} onClick={clearDirectoryTriageHandoff} search={active ? { especialidade: item.slug, cidade: city, uf: locationUf, bairro: locationNeighborhood, regiao: "", prioridade: locationUf ? "regiao" : "" } : {}}
                data-eut-home-motion="card" className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors duration-150 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none">
                <div className="overflow-hidden bg-brand-navy/10">
                  <img src={item.src} alt={item.alt} width={1200} height={630} loading="lazy" decoding="async"
                    data-eut-home-motion-image="" className="aspect-[40/21] max-h-56 w-full object-cover" />
                </div>
                <div className="flex flex-1 items-center justify-between gap-3 p-5">
                  <div>
                    <h3 className="font-bold text-foreground">{item.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{item.subtitle}</p>
                  </div>
                  <ArrowRight data-eut-home-motion-arrow="" className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                </div>
              </Link>
            </li>
          ); })}
        </ul>
        {categoriesLoading ? <p role="status" className="mt-4 text-sm text-muted-foreground">Consultando especialidades disponíveis…</p> : categoriesError ? <p role="status" className="mt-4 text-sm text-muted-foreground">Catálogo indisponível no momento. Consulte todos os serviços.</p> : (
          <ul aria-label="Outras especialidades ativas" className="mt-4 flex flex-wrap gap-2">
            {categories.filter(category => !HOME_VISUALS.some(item => item.slug === category.slug)).map(category => (
              <li key={category.slug}><Link to="/tecnicos" onClick={clearDirectoryTriageHandoff} search={{ especialidade: category.slug, cidade: city, uf: locationUf, bairro: locationNeighborhood, regiao: "", prioridade: locationUf ? "regiao" : "" }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">{category.label} <ArrowRight className="h-4 w-4 text-primary" aria-hidden="true" /></Link></li>
            ))}
          </ul>
        )}
        </div>
      </section>

      <SponsoredPublicSlot slotKey="home.content_1" routePath="/" />

      <section aria-labelledby="home-modalidades" className="border-b border-border bg-muted/30 px-4 py-10 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary"><span aria-hidden="true" className="eut-home-scroll-mark h-0.5 w-6 shrink-0 rounded-full bg-primary" />Como funciona</p>
          <h2 id="home-modalidades" className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">Três modalidades de atendimento</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Busque pelo formato adequado ao seu problema. A disponibilidade e a logística precisam ser combinadas com o profissional.</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {HOME_MODALITIES.map(({code, icon: Icon, title, description}) => (
              <li key={code}>
                <Link to="/tecnicos" onClick={clearDirectoryTriageHandoff} search={{ especialidade: "Todas", cidade: city, uf: locationUf, bairro: locationNeighborhood, regiao: "", prioridade: locationUf ? "regiao" : "", modalidade: code }}
                  data-eut-home-motion="card" className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 transition-colors duration-150 hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                  <h3 className="mt-4 text-lg font-bold text-foreground">{title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary">Buscar nesta modalidade <ArrowRight data-eut-home-motion-arrow="" className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Os filtros consideram modalidades declaradas. Reparo em bancada exige logística combinada; não encaminhamos clientes ao endereço do técnico como padrão.</p>
          <Link to="/como-funciona" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">Entenda como funciona <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </section>

      <HomePublicProof />

      <AdSensePublicUnit />

      <section aria-labelledby="home-transparencia" className="border-y border-border bg-card px-4 py-10 sm:py-14">
        <div className="mx-auto grid max-w-6xl items-center gap-6 md:grid-cols-[0.7fr_1fr]">
          <img src={techImg} alt="Técnica de informática fazendo manutenção em computador e roteador" width={1280} height={960} loading="lazy" className="aspect-[4/3] max-h-72 w-full rounded-2xl object-cover" />
          <div>
            <h2 id="home-transparencia" className="text-2xl font-bold text-foreground">Encontre com transparência</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Compare perfis e combine orçamento e disponibilidade diretamente. Publicação não significa verificação, certificação ou garantia técnica.</p>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {TRUST.map(({ icon: I, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><I className="h-5 w-5" aria-hidden /></span>
                  <div><h3 className="text-sm font-semibold text-foreground">{title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p></div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">Acesso privado ao contato pode ter valor de conveniência informado antes do pagamento.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="home-suporte" className="px-4 py-10 sm:py-14">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 rounded-2xl border border-border bg-card p-5 sm:p-8">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary"><span aria-hidden="true" className="eut-home-scroll-mark h-0.5 w-6 shrink-0 rounded-full bg-primary" />Suporte</p>
            <h2 id="home-suporte" className="mt-2 text-2xl font-bold text-foreground">Precisa de orientação?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Tire dúvidas sobre a busca ou peça ajuda ao portal pelo atendimento orientado.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Dialog>
              <DialogTrigger asChild>
                <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground hover:border-primary focus-visible:ring-2 focus-visible:ring-primary"><CircleHelp className="h-4 w-4" aria-hidden="true" /> Perguntas frequentes</button>
              </DialogTrigger>
              <DialogContent className="max-h-[85dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-xl motion-reduce:animate-none">
                <DialogTitle>Dúvidas sobre encontrar um técnico</DialogTitle>
                <DialogDescription>Orientações sobre o diretório, os perfis e o acesso aos contatos.</DialogDescription>
                <div className="space-y-2">
                  {FAQ.slice(0, 4).map(item => (
                    <details key={item.q} className="rounded-lg border border-border bg-card p-3">
                      <summary className="cursor-pointer py-1 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary">{item.q}</summary>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                    </details>
                  ))}
                </div>
                <Link to="/faq" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">Ver todas as perguntas</Link>
              </DialogContent>
            </Dialog>
            <button type="button" onClick={() => openFreeHelp(portalHelpContext("home"))} data-eut-home-motion="action" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"><span data-eut-home-motion-content="" className="inline-flex items-center gap-2">Pedir orientação <ArrowRight className="h-4 w-4" aria-hidden="true" /></span></button>
          </div>
          <Link to="/faq" className="text-xs font-medium text-primary underline underline-offset-4">Consultar a central de perguntas</Link>
        </div>
      </section>

      <HomeRegionalCounts city={city} uf={locationUf} categories={categories} />
    </PageShell>
  );
}
