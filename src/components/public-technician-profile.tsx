import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { openFreeHelp } from "@/lib/free-search-help";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BadgeInfo, BriefcaseBusiness, CalendarDays, CarFront, Check,
  ChevronRight, Copy, GraduationCap, Handshake, LockKeyhole, MapPin, Share2,
  MessageSquareText, MonitorCheck, Navigation, Sparkles, Wrench,
} from "lucide-react";
import { publicServiceModalitySummary } from "@/lib/service-modality-contract";
import type { PublicTechnician } from "@/lib/technicians.functions";
import { parseProfessionalBio } from "@/lib/technician-profile-enrichment";
import { TechnicianAvatar } from "@/components/technician-avatar";
import { PublicProfileConnections, type PublicSeoLinks } from "@/components/public-seo-discovery";
import { formatPublicLocation, placeKey } from "@/lib/location-labels";
import { categoryLabel, useActiveCategories } from "@/hooks/use-active-categories";
import { serviceLabel, useActiveServices } from "@/hooks/use-active-services";
import { centsToBrl, EQUIPMENT, hasDeclaredTechnicianOperations, TRANSPORT, WINDOWS } from "@/lib/technician-operations-contract";

const searchableService = (value: string) => value.normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

/** Presentation only: uses fields from the published and sanitized technician
 * profile. Never loads or guesses private contacts, ratings or endorsements.
 */
export function PublicTechnicianProfile({ technician: t, links }: { technician: PublicTechnician; links?: PublicSeoLinks }) {
  const lastProfile = useRef<string | null>(null);
  useEffect(() => {
    if (lastProfile.current === t.id) return;
    lastProfile.current = t.id;
    trackDiscoveryEvent("technician_profile_viewed");
  }, [t.id]);
  const [shareStatus, setShareStatus] = useState<"copied" | "unavailable" | null>(null);
  const [serviceFilter, setServiceFilter] = useState("");
  // Only the server-approved public slug is shared, never URL queries, fragments,
  // private contacts or preview hostnames.
  const publicProfileUrl = () =>
    `https://www.encontreumtecnico.com.br/tecnicos/${encodeURIComponent(t.public_slug)}`;

  async function copyPublicProfileUrl() {
    if (!navigator.clipboard?.writeText) { setShareStatus("unavailable"); return; }
    try {
      await navigator.clipboard.writeText(publicProfileUrl());
      setShareStatus("copied");
    } catch {
      setShareStatus("unavailable");
    }
  }

  async function sharePublicProfileUrl() {
    if (typeof navigator.share !== "function") {
      await copyPublicProfileUrl();
      return;
    }
    setShareStatus(null);
    try {
      await navigator.share({
        title: `Perfil de ${t.display_name} — Encontre um Técnico`,
        url: publicProfileUrl(),
      });
    } catch (error) {
      // Cancelling the system share sheet is not an error or a reason to copy.
      if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return;
      await copyPublicProfileUrl();
    }
  }
  const { categories } = useActiveCategories();
  const { services } = useActiveServices();
  const location = formatPublicLocation(t);
  const additionalCities = (t.coverage_cities ?? []).filter((c, i, all) =>
    (placeKey(c.name) !== placeKey(t.city) || c.uf !== t.state_uf) &&
    all.findIndex(x => placeKey(x.name) === placeKey(c.name) && x.uf === c.uf) === i);
  const topCategories = t.specialties.slice(0, 4);
  const extraCategories = Math.max(0, t.specialties.length - topCategories.length);
  const operations = t.operations && hasDeclaredTechnicianOperations(t.operations) ? t.operations : null;
  const cityLabel = (id: number) => (t.coverage_cities ?? []).find(city => city.id === id);
  const professionalBio = parseProfessionalBio(t.bio);
  const serviceOptions = t.service_slugs.map(slug => {
    const service = services.find(item => item.slug === slug);
    const category = service && categories.find(item => item.slug === service.category_slug);
    return { slug, label: serviceLabel(slug, services), categorySlug: category?.slug ?? null };
  });
  const activeServiceFilter = serviceOptions.length >= 6 ? serviceFilter.trim() : "";
  const normalizedServiceFilter = searchableService(activeServiceFilter);
  const filteredServices = normalizedServiceFilter
    ? serviceOptions.filter(item => {
        // Only an active catalog relationship can make a category searchable.
        const category = categories.find(category => category.slug === item.categorySlug);
        return searchableService(item.label).includes(normalizedServiceFilter)
          || Boolean(category && searchableService(category.label).includes(normalizedServiceFilter));
      })
    : serviceOptions;
  // Only trust active catalog relationships; keep unrecognized legacy slugs visible.
  const serviceGroups: { key: string; label: string; items: typeof serviceOptions }[] = [];
  for (const item of filteredServices) {
    const key = item.categorySlug ?? "__sem_categoria__";
    const group = serviceGroups.find(existing => existing.key === key);
    if (group) group.items.push(item);
    else serviceGroups.push({
      key,
      label: item.categorySlug
        ? categories.find(category => category.slug === item.categorySlug)?.label ?? item.categorySlug
        : "Outros serviços declarados",
      items: [item],
    });
  }
  const showGroupHeadings = new Set(serviceOptions.map(item => item.categorySlug ?? "__sem_categoria__")).size > 1;

  return (
    <div className="relative min-h-screen overflow-clip bg-gradient-to-b from-accent/60 via-background to-background pb-28 lg:pb-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-dot-grid text-primary/[0.055] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pt-9">
        <nav aria-label="Caminho de navegação" className="mb-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link to="/" className="transition-colors hover:text-primary">Início</Link>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          <Link to="/tecnicos" className="transition-colors hover:text-primary">Técnicos</Link>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          <span className="max-w-[220px] truncate font-medium text-foreground" aria-current="page">{t.display_name}</span>
        </nav>

        <section aria-labelledby="tecnico-nome" className="relative isolate overflow-hidden rounded-[24px] bg-brand-navy p-4 sm:p-9 text-brand-navy-foreground shadow-[0_24px_70px_-24px_rgba(7,28,57,.5)] lg:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 h-[380px] w-[380px] rounded-full bg-primary/25 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 left-1/4 h-[320px] w-[440px] rounded-full bg-brand-glow/10 blur-3xl" />
          <div className="relative grid gap-4 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-center">
            <div className="min-w-0">
              <div className="flex min-w-0 items-start gap-4 sm:gap-6">
                <div className="relative shrink-0 rounded-2xl border border-white/20 bg-white/10 p-1.5 sm:rounded-[26px] sm:p-2 shadow-[0_18px_40px_-18px_rgba(0,0,0,.55)]">
                  <TechnicianAvatar name={t.display_name} avatarPath={t.avatar_path}
                    className="h-20 w-20 border-white/30 ring-2 ring-white/10 sm:h-28 sm:w-28 lg:h-32 lg:w-32" loading="eager" />
                  <span aria-hidden="true" className="absolute -bottom-2 -right-2 inline-flex h-7 w-7 items-center justify-center rounded-xl border border-white/20 bg-brand-glow sm:h-10 sm:w-10 text-brand-navy shadow-lg">
                    <BriefcaseBusiness className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                      <MonitorCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Perfil profissional publicado
                    </span>
                    {t.referral_highlight && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200/40 bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-50">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Destaque por indicações
                      </span>
                    )}
                  </div>
                  <h1 id="tecnico-nome" className="mt-2 break-words text-2xl font-extrabold sm:mt-3 leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">{t.display_name}</h1>
                  <p className="mt-2 flex items-start gap-2 text-sm leading-5 text-white/85 sm:text-base">
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-glow" aria-hidden="true" />
                    <span>{location}</span>
                  </p>

                  {t.online_now && <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-emerald-200"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-emerald-300" />Atividade recente · disponibilidade não garantida</p>}
                </div>
              </div>
              <p className="mt-4 max-w-xl text-sm leading-5 text-white/80">Conte o que aconteceu. Não precisa saber o nome técnico do serviço.</p>
              <div className="mt-3 grid w-full gap-2 sm:flex sm:flex-wrap">
                <button type="button" data-eut-profile-motion="action" aria-haspopup="dialog" onClick={() => openFreeHelp({ mode: "direct", technicianId: t.id, technicianName: t.display_name })}
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-glow px-5 text-sm font-extrabold text-brand-navy shadow-lg shadow-black/15 transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transform-none motion-reduce:transition-none">
                  Descrever meu problema <ArrowUpRight aria-hidden="true" data-eut-profile-motion-arrow className="h-4 w-4 motion-reduce:transform-none motion-reduce:transition-none" />
                </button>
                <a href="#servicos"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:transition-none">
                  Conhecer os serviços <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </a>
              </div>
              <Link to="/area-cliente" search={{ tecnico: t.id }} className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-white/90 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <LockKeyhole aria-hidden="true" className="h-4 w-4 shrink-0" /> Registrar pedido na minha conta
              </Link>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <button type="button" onClick={() => { void copyPublicProfileUrl(); }}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-xs font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  <Copy aria-hidden="true" className="h-4 w-4" /> Copiar link do perfil
                </button>
                <button type="button" onClick={() => { void sharePublicProfileUrl(); }}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-xs font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  <Share2 aria-hidden="true" className="h-4 w-4" /> Compartilhar perfil
                </button>
              </div>
              {shareStatus && <p role="status" aria-live="polite" className="mt-2 text-sm text-white/85">
                {shareStatus === "copied" ? "Link público copiado para compartilhar." : "Copie o endereço desta página pelo navegador."}
              </p>}
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-3 sm:p-5 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[.17em] text-white/65">Informações do perfil</p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:mt-4">
                <div><strong className="block text-2xl font-extrabold sm:text-3xl text-white">{t.specialties.length}</strong><span className="mt-1 block text-xs text-white/75">Áreas declaradas</span></div>
                <div><strong className="block text-2xl font-extrabold sm:text-3xl text-white">{t.service_slugs.length}</strong><span className="mt-1 block text-xs text-white/75">Serviços listados</span></div>
              </div>
              <div className="mt-3 flex items-start gap-2 border-t border-white/15 pt-3">
                <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-glow" />
                <p className="text-xs leading-5 text-white/80">Base informada: <span className="font-semibold text-white">{t.city}{t.state_uf ? `/${t.state_uf}` : ""}</span>{additionalCities.length > 0 ? ` · +${additionalCities.length} ${additionalCities.length === 1 ? "outro município declarado" : "outros municípios declarados"}` : ""}.</p>
              </div>
              <p className="mt-3 text-xs leading-5 text-white/70">Dados declarados, não avaliações ou certificações emitidas pela plataforma.</p>
            </div>
          </div>
          {topCategories.length > 0 && (
            <div className="relative mt-4 flex flex-wrap gap-2 border-t border-white/15 pt-3 sm:mt-7 sm:pt-6" aria-label="Áreas de atuação informadas">
              {topCategories.map((slug) => (
                <span key={slug} className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/95">{categoryLabel(slug, categories)}</span>
              ))}
              {extraCategories > 0 && <a href="#especialidades" className="rounded-full border border-brand-glow/40 bg-brand-glow/15 px-3 py-1.5 text-xs font-semibold text-brand-navy-foreground hover:bg-white/20">+{extraCategories} áreas</a>}
            </div>
          )}
        </section>

        <nav aria-label="Seções deste perfil" className="mt-3 grid grid-cols-2 gap-2 sm:mt-5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          {([
            { href: "#especialidades", label: "Especialidades", icon: BriefcaseBusiness },
            { href: "#servicos", label: "Serviços", icon: Wrench },
            { href: "#atendimento", label: "Cobertura", icon: MapPin },
            ...(operations ? [{ href: "#condicoes", label: "Condições", icon: Navigation }] : []),
            { href: "#sobre", label: "Sobre", icon: BadgeInfo },
          ]).map(({ href, label, icon: Icon }) => (
            <a key={href} href={href} className="group flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card/95 px-2.5 py-2 sm:min-h-16 sm:gap-2.5 sm:rounded-2xl sm:py-3 text-sm font-bold text-foreground shadow-sm transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none motion-reduce:transition-none sm:px-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:h-9 sm:w-9 sm:rounded-xl"><Icon aria-hidden="true" className="h-[18px] w-[18px]" /></span>
              <span className="min-w-0 flex-1 break-words">{label}</span>
              <ArrowRight aria-hidden="true" className="hidden h-4 w-4 shrink-0 text-primary/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none md:block" />
            </a>
          ))}
        </nav>

        <div className="mt-7 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <section id="especialidades" data-eut-profile-motion="section" aria-labelledby="titulo-areas" className="eut-card-lift scroll-mt-24 rounded-[24px] border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><BriefcaseBusiness className="h-5 w-5" aria-hidden="true" /></span>
                <div><p className="text-xs font-bold uppercase tracking-[.17em] text-primary">Áreas de atuação</p><h2 id="titulo-areas" className="mt-1 text-xl font-bold text-card-foreground sm:text-2xl">Especialidades informadas</h2></div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {t.specialties.length ? t.specialties.map(slug => {
                  const label = categoryLabel(slug, categories);
                  const active = categories.some(category => category.slug === slug);
                  return active ? (
                    <Link key={slug} to="/tecnicos" search={{ especialidade: slug, cidade: "", regiao: "" }}
                      aria-label={`Buscar técnicos de ${label}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-sm font-medium text-primary transition-colors hover:border-primary/50 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none">
                      {label} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span key={slug} className="rounded-xl border border-border bg-muted/60 px-3 py-2 text-sm font-medium text-foreground">{label}</span>
                  );
                }) : <p className="text-sm text-muted-foreground">Ainda não há especialidades informadas neste perfil.</p>}
              </div>
            </section>
            <section id="servicos" data-eut-profile-motion="section" aria-labelledby="titulo-servicos" className="eut-card-lift scroll-mt-24 rounded-[24px] border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Wrench className="h-5 w-5" aria-hidden="true" /></span>
                <div><p className="text-xs font-bold uppercase tracking-[.17em] text-primary">O que este profissional informa realizar</p><h2 id="titulo-servicos" className="mt-1 text-xl font-bold text-card-foreground sm:text-2xl">Serviços disponíveis no perfil</h2></div>
              </div>
              {t.service_slugs.length ? (
                <>
                  {serviceOptions.length >= 6 && <div className="mt-5">
                    <label htmlFor="filtro-servicos-perfil" className="block text-sm font-semibold text-foreground">Encontrar serviço neste perfil</label>
                    <input id="filtro-servicos-perfil" type="search" value={serviceFilter}
                      onChange={event => setServiceFilter(event.target.value)}
                      placeholder="Ex.: manutenção, Wi-Fi"
                      className="mt-2 min-h-11 w-full rounded-xl border border-input bg-background px-4 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
                  </div>}
                  {activeServiceFilter && <p role="status" className="mt-3 text-xs text-muted-foreground">
                    {filteredServices.length} de {serviceOptions.length} serviços correspondem à busca.
                  </p>}
                  {filteredServices.length ? <div className="mt-5 space-y-5">
                    {serviceGroups.map(group => <div key={group.key}
                      role={showGroupHeadings ? "group" : undefined}
                      aria-label={showGroupHeadings ? `Serviços de ${group.label}` : undefined}>
                      {showGroupHeadings && <h3 className="mb-3 text-sm font-bold text-foreground">{group.label}</h3>}
                      <ul className="grid gap-3 sm:grid-cols-2">
                        {group.items.map(({ slug, label }) => <li key={slug}>
                      <button type="button"
                        onClick={() => openFreeHelp({ mode: "direct", technicianId: t.id, technicianName: t.display_name, service: label })}
                        aria-label={`Solicitar atendimento para ${label}`}
                        data-eut-profile-motion="service"
                        className="group flex min-h-16 w-full items-center gap-3 rounded-xl border border-border bg-accent/40 p-3.5 text-left text-sm font-medium leading-5 text-foreground transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none motion-reduce:transition-none">
                        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Check className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1 break-words">{label}</span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary">Pedir <ArrowUpRight aria-hidden="true" data-eut-profile-motion-arrow className="h-4 w-4" /></span>
                      </button>
                        </li>)}
                      </ul>
                    </div>)}
                  </div> : <div className="mt-4 rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                    Nenhum serviço deste perfil corresponde ao termo.
                    <button type="button" onClick={() => setServiceFilter("")}
                      className="mt-2 block min-h-11 rounded-lg px-3 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                      Limpar filtro
                    </button>
                  </div>}
                </>
              ) : <p className="mt-4 text-sm text-muted-foreground">Os serviços específicos ainda não foram detalhados.</p>}
              <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">Selecione um serviço para descrevê-lo no atendimento seguro, sem liberar telefone. Os serviços são declarados pelo profissional; confirme os detalhes antes de contratar.</p>
            </section>
            <section id="atendimento" data-eut-profile-motion="section" aria-labelledby="titulo-atendimento"
              className="eut-card-lift scroll-mt-24 rounded-[24px] border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.17em] text-primary">Cobertura informada pelo profissional</p>
                  <h2 id="titulo-atendimento" className="mt-1 text-xl font-bold text-card-foreground sm:text-2xl">Onde este técnico atende</h2>
                </div>
              </div>
              {t.service_radius_km != null && (
                <p className="mt-3 rounded-xl bg-accent/60 p-3 text-sm font-semibold text-foreground">
                  Raio declarado: até {t.service_radius_km} km em linha reta, aproximadamente, a partir
                  do centro de referência da cidade-base.
                </p>
              )}
              {additionalCities.length > 0 ? (
                <>
                  <h3 className="mt-5 text-sm font-semibold text-foreground">
                    Outros municípios atendidos ({additionalCities.length})
                  </h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {additionalCities.map(city => (
                      <li key={city.id}>
                        <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: city.name, regiao: "", uf: city.uf }}
                          aria-label={`Ver técnicos em ${city.name}/${city.uf}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-sm font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none">
                          {city.name}/{city.uf} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <p className="mt-3 text-sm text-muted-foreground">
                Outros municípios não informados neste perfil.
              </p>}
              <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
                Os nomes são selecionados do catálogo de municípios com códigos IBGE. A área é declarada
                pelo técnico, não georreferenciamento de sua residência nem garantia de deslocamento,
                tempo de chegada ou disponibilidade.
              </p>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{publicServiceModalitySummary(t.service_modalities)}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: t.city, regiao: "", uf: t.state_uf ?? "" }}
                  className="font-semibold text-primary underline-offset-4 hover:underline">
                  Ver outros perfis com esta localidade →
                </Link>
                <Link to="/cobertura" className="font-semibold text-primary underline-offset-4 hover:underline">
                  Explorar cobertura publicada →
                </Link>
              </div>
            </section>
            {operations && <section id="condicoes" data-eut-profile-motion="section" aria-labelledby="titulo-condicoes"
              className="eut-card-lift scroll-mt-24 rounded-[24px] border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Navigation className="h-5 w-5" aria-hidden="true" /></span>
                <div><p className="text-xs font-bold uppercase tracking-[.17em] text-primary">Dados opcionais declarados</p>
                  <h2 id="titulo-condicoes" className="mt-1 text-xl font-bold text-card-foreground sm:text-2xl">Como costuma atender</h2></div>
              </div>
              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                {operations.equipment.length > 0 && <div><dt className="font-bold text-foreground">Ferramentas e equipamentos</dt><dd className="mt-1 text-muted-foreground">{EQUIPMENT.filter(option => operations.equipment.includes(option.code)).map(option => option.label).join(" · ")}</dd></div>}
                {operations.transport_mode && <div><dt className="font-bold text-foreground">Locomoção</dt><dd className="mt-1 text-muted-foreground">{TRANSPORT.find(option => option.code === operations.transport_mode)?.label}</dd></div>}
                {operations.service_windows.length > 0 && <div><dt className="font-bold text-foreground">Períodos habituais</dt><dd className="mt-1 text-muted-foreground">{WINDOWS.filter(option => operations.service_windows.includes(option.code)).map(option => option.label).join(" · ")}</dd></div>}
                {operations.can_travel && <div><dt className="font-bold text-foreground">Viagens</dt><dd className="mt-1 text-muted-foreground">Declara disponibilidade para viajar</dd></div>}
                {operations.eta_business_minutes != null && <div><dt className="font-bold text-foreground">Estimativa em horário comercial</dt><dd className="mt-1 text-muted-foreground">{operations.eta_business_minutes} minutos após confirmação, sujeito à agenda</dd></div>}
                {operations.eta_outside_minutes != null && <div><dt className="font-bold text-foreground">Estimativa fora do horário comercial</dt><dd className="mt-1 text-muted-foreground">{operations.eta_outside_minutes} minutos após confirmação, sujeito à agenda</dd></div>}
                {operations.free_city_ids.length > 0 && <div><dt className="font-bold text-foreground">Cidades declaradas sem taxa de deslocamento</dt><dd className="mt-1 text-muted-foreground">{operations.free_city_ids.map(cityLabel).filter(city => city != null).map(city => `${city.name}/${city.uf}`).join(" · ")}</dd></div>}
                {operations.paid_city_ids.length > 0 && <div><dt className="font-bold text-foreground">Cidades com possível cobrança de deslocamento</dt><dd className="mt-1 text-muted-foreground">{operations.paid_city_ids.map(cityLabel).filter(city => city != null).map(city => `${city.name}/${city.uf}`).join(" · ")}</dd></div>}
                {operations.free_km != null && <div><dt className="font-bold text-foreground">Faixa sem cobrança</dt><dd className="mt-1 text-muted-foreground">Até {operations.free_km} km declarados</dd></div>}
                {operations.km_rate_cents != null && <div><dt className="font-bold text-foreground">Deslocamento estimado</dt><dd className="mt-1 text-muted-foreground">R$ {centsToBrl(operations.km_rate_cents)} por km{operations.km_threshold != null ? ` até ${operations.km_threshold} km` : ""}{operations.km_rate_after_cents != null && operations.km_threshold != null ? `; depois R$ ${centsToBrl(operations.km_rate_after_cents)} por km` : ""}</dd></div>}
              </dl>
              <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">São condições informadas pelo profissional, sem verificação de posse, escala, prazo ou distância pela plataforma. Confirme agenda, rota e orçamento antes do serviço. A taxa de acesso ao contato do portal é independente dos valores de deslocamento.</p>
            </section>}
            <section id="sobre" data-eut-profile-motion="section" aria-labelledby="titulo-sobre" className="eut-card-lift scroll-mt-24 rounded-[24px] border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><BadgeInfo className="h-5 w-5" aria-hidden="true" /></span>
                <div><p className="text-xs font-bold uppercase tracking-[.17em] text-primary">Apresentação pessoal</p><h2 id="titulo-sobre" className="mt-1 text-xl font-bold text-card-foreground sm:text-2xl">Sobre o profissional</h2></div>
              </div>
              {professionalBio.introduction || professionalBio.sections.length > 0 ? (
                <>
                  {professionalBio.introduction && (
                    <p className="mt-5 whitespace-pre-line text-sm leading-7 text-foreground sm:text-base">
                      {professionalBio.introduction}
                    </p>
                  )}
                  {professionalBio.sections.length > 0 && (
                    <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Detalhes profissionais declarados">
                      {professionalBio.sections.map(({ id, label, text }) => {
                        const Icon = {
                          experience: BriefcaseBusiness,
                          training: GraduationCap,
                          tools: Wrench,
                          mobility: CarFront,
                          schedule: CalendarDays,
                        }[id];
                        return (
                          <section key={id} className="min-w-0 rounded-2xl border border-border bg-accent/40 p-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                              <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                              {label}
                            </h3>
                            <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-foreground">{text}</p>
                          </section>
                        );
                      })}
                    </div>
                  )}
                  <p className="mt-4 text-xs text-muted-foreground">
                    Informações declaradas pelo titular. Confirme ferramentas, deslocamento e horários antes de solicitar atendimento.
                  </p>
                </>
              ) : (
                <p className="mt-5 text-sm leading-7 text-muted-foreground">
                  A apresentação pessoal ainda não está disponível. Consulte as especialidades e os serviços declarados acima.
                </p>
              )}
            </section>
            <section aria-labelledby="titulo-transparencia" className="rounded-2xl border border-primary/15 bg-accent/60 p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[.17em] text-primary">Confiança é transparência</p>
              <h2 id="titulo-transparencia" className="mt-2 text-xl font-bold text-foreground sm:text-2xl">Saiba como o portal funciona</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div><LockKeyhole className="h-6 w-6 text-primary" aria-hidden="true" /><h3 className="mt-3 text-sm font-bold text-foreground">Contato protegido</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Número privado, não exibido no perfil público.</p></div>
                <div><Handshake className="h-6 w-6 text-primary" aria-hidden="true" /><h3 className="mt-3 text-sm font-bold text-foreground">Negociação direta</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Cliente e técnico definem os detalhes entre si, sem intermediação.</p></div>
                <div><Navigation className="h-6 w-6 text-primary" aria-hidden="true" /><h3 className="mt-3 text-sm font-bold text-foreground">Região declarada</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Localidade informada pelo técnico, sem promessa de distância ou disponibilidade.</p></div>
              </div>
            </section>
          </div>

          <aside id="solicitar" aria-labelledby="titulo-solicitar" className="lg:sticky lg:top-28">
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_14px_44px_-26px_rgba(7,28,57,.45)]">
              <div className="bg-gradient-to-r from-primary to-brand-navy p-6 text-white">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/15"><MessageSquareText className="h-5 w-5" aria-hidden="true" /></div>
                <p className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-white/75">Próximo passo</p>
                <h2 id="titulo-solicitar" className="mt-1 text-xl font-bold text-white">Precisa de atendimento?</h2>
                <p className="mt-2 text-sm leading-6 text-white/85">Descreva sua necessidade para organizar o pedido com segurança.</p>
              </div>
              <div className="space-y-3 p-5">
                <button type="button" data-eut-profile-motion="action" aria-haspopup="dialog" onClick={() => openFreeHelp({ mode: "direct", technicianId: t.id, technicianName: t.display_name })} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-center text-sm font-bold text-primary-foreground shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  Descrever meu problema <ArrowRight data-eut-profile-motion-arrow className="h-4 w-4" aria-hidden="true" />
                </button>
                <Link to="/area-cliente" search={{ tecnico: t.id }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-accent/50 px-4 text-center text-sm font-semibold text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  Registrar pedido na minha conta <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <p className="text-xs leading-5 text-muted-foreground">O atendimento guiado envia sua necessidade à equipe do portal. Na sua conta, acompanhe pedidos privados e decida se deseja compartilhá-los com o técnico.</p>
                <p className="border-t border-border pt-3 text-xs leading-5 text-muted-foreground">O envio depende do consentimento do cliente. Nenhum número é revelado aqui. O pagamento está pausado. O funil registra seu interesse sem liberar telefone privado.</p>
              </div>
            </div>
            <Link to="/tecnicos" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar à busca</Link>
          </aside>
        </div>
        <PublicProfileConnections links={links} />
      </div>

      <nav aria-label="Ações rápidas deste técnico" className="fixed inset-x-3 bottom-[calc(.75rem+env(safe-area-inset-bottom))] z-30 flex gap-2 rounded-2xl border border-border bg-background/95 p-2 shadow-[0_12px_44px_-16px_rgba(7,28,57,.45)] backdrop-blur-xl lg:hidden">
        <button type="button" data-eut-profile-motion="mobile-action" aria-haspopup="dialog" onClick={() => openFreeHelp({ mode: "direct", technicianId: t.id, technicianName: t.display_name })} className="inline-flex min-h-12 min-w-0 flex-[1.5] items-center justify-center gap-2 rounded-xl bg-primary px-2 text-center text-xs font-bold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm">
          <MessageSquareText data-eut-profile-motion-icon className="h-4 w-4 shrink-0" aria-hidden="true" /> Descrever problema
        </button>
        <Link to="/area-cliente" search={{ tecnico: t.id }} className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border border-primary/25 bg-accent px-2 text-center text-xs font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm">
          <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" /> Minha conta
        </Link>
      </nav>
    </div>
  );
}
