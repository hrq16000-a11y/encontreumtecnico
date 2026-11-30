import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BriefcaseBusiness, MapPin, Sparkles, Wrench } from "lucide-react";
import { publicServiceModalitySummary } from "@/lib/service-modality-contract";
import type { PublicTechnician } from "@/lib/technicians.functions";
import { TechnicianAvatar } from "@/components/technician-avatar";
import { hasPublicTechnicianPhoto } from "@/lib/public-avatar-path";
import { formatPublicLocation, placeKey } from "@/lib/location-labels";
import { publicTechnicianBioPreview } from "@/lib/technician-public-bio-preview";
import { useActiveCategories, categoryLabel } from "@/hooks/use-active-categories";
import { useActiveServices, serviceLabel } from "@/hooks/use-active-services";

type Categories = ReturnType<typeof useActiveCategories>["categories"];
type Services = ReturnType<typeof useActiveServices>["services"];

export function TechnicianSearchCard({ technician: t, categories, services, localMatch }: {
  technician: PublicTechnician;
  categories: Categories;
  services: Services;
  localMatch?: string | null;
}) {
  // Only the curated, published technician record feeds this component.
  const specialtyPreview = t.specialties.slice(0, 3);
  const servicePreview = t.service_slugs.slice(0, 3);
  const moreSpecialties = Math.max(0, t.specialties.length - specialtyPreview.length);
  const moreServices = Math.max(0, t.service_slugs.length - servicePreview.length);
  const additionalCities = (t.coverage_cities ?? []).filter((c, i, all) =>
    (placeKey(c.name) !== placeKey(t.city) || c.uf !== t.state_uf) &&
    all.findIndex(x => placeKey(x.name) === placeKey(c.name) && x.uf === c.uf) === i);
  const declaredCities = additionalCities.slice(0, 2);
  const moreCities = Math.max(0, additionalCities.length - declaredCities.length);
  const location = formatPublicLocation(t);
  const bioPreview = publicTechnicianBioPreview(t.bio);
  const hasPhoto = hasPublicTechnicianPhoto(t.avatar_path);
  // Public-field enrichment, not proof that a private wizard or address is 100% complete.
  const enrichedProfile = hasPhoto && Boolean(t.bio?.trim()) && Boolean(t.city.trim()) &&
    Boolean(t.state_uf) && t.specialties.length > 0 && t.service_slugs.length > 0;

  return (
    <Link to="/tecnicos/$tecnicoId" params={{ tecnicoId: t.public_slug }}
      aria-label={"Ver perfil e serviços de " + t.display_name}
      data-eut-directory-motion="card"
      className={"eut-card-lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[26px] border-2 bg-card transition-[border-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none " +
        (t.online_now
          ? "border-emerald-400/75 shadow-[0_0_0_1px_rgba(16,185,129,0.2),0_12px_32px_-18px_rgba(16,185,129,0.7)] hover:border-emerald-300 hover:shadow-lg"
          : enrichedProfile
            ? "border-sky-400/65 shadow-[0_0_0_1px_rgba(56,189,248,0.18),0_12px_32px_-20px_rgba(56,189,248,0.6)] hover:border-sky-300 hover:shadow-lg"
            : hasPhoto
              ? "border-violet-400/45 shadow-sm hover:border-violet-400 hover:shadow-lg"
              : "border-primary/20 shadow-sm hover:border-primary/60 hover:shadow-xl")}>
      <div className="relative isolate bg-gradient-to-br from-brand-navy via-[#194467] to-[#0c2d4e] px-5 pb-10 pt-6 text-brand-navy-foreground sm:px-6 sm:pt-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-52 w-52 rounded-full bg-brand-glow/20 blur-3xl" />
        <Wrench aria-hidden="true" data-eut-directory-motion-wrench className="pointer-events-none absolute -right-3 top-6 h-24 w-24 rotate-[-20deg] text-white/10" strokeWidth={1} />
        {(t.online_now || enrichedProfile || hasPhoto) && (
          <span aria-hidden="true" className={"pointer-events-none absolute right-4 top-3 h-2.5 w-2.5 rounded-full ring-4 " +
            (t.online_now ? "bg-emerald-300 ring-emerald-300/20" : enrichedProfile
              ? "bg-sky-300 ring-sky-300/20" : "bg-violet-300 ring-violet-300/20")} />
        )}
        <div className="relative flex min-w-0 items-start gap-4">
          <div data-eut-directory-motion-avatar className="shrink-0">
            <TechnicianAvatar name={t.display_name} avatarPath={t.avatar_path}
              className="h-[76px] w-[76px] shrink-0 rounded-2xl border-2 border-white/35 ring-4 ring-white/10 shadow-lg sm:h-[84px] sm:w-[84px]" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.13em] text-white/80">
              <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Perfil profissional
            </span>
            <h2 className="mt-2 break-words text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl">{t.display_name}</h2>
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-white/85 sm:text-sm">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-glow" aria-hidden="true" />
              <span className="break-words">Cidade-base: {location}</span>
            </p>
          </div>
        </div>
      </div>
      <div className="relative -mt-4 flex flex-1 flex-col rounded-t-[22px] bg-card px-5 pb-5 pt-5 sm:px-6">
        {(t.online_now || t.referral_highlight || localMatch) && (
        <div className="flex flex-wrap gap-1.5">
          {t.online_now && (
            <span title="Atividade recente, sem garantia de disponibilidade" className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/15 motion-safe:animate-pulse" /> Atividade recente
            </span>
          )}
          {t.referral_highlight && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Destaque por indicações
            </span>
          )}
          {localMatch && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-accent px-3 py-1 text-[11px] font-bold text-primary">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {localMatch}
            </span>
          )}
        </div>
        )}

        <div className="mt-4">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.13em] text-muted-foreground">
            <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden="true" /> Áreas declaradas
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {specialtyPreview.map(slug => (
              <li key={slug} className="max-w-full break-words rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs font-semibold text-foreground">
                {categoryLabel(slug, categories)}
              </li>
            ))}
            {moreSpecialties > 0 && <li className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">+{moreSpecialties} áreas</li>}
            {specialtyPreview.length === 0 && <li className="text-xs text-muted-foreground">Não informadas</li>}
          </ul>
        </div>

        <div className="mt-4">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.13em] text-muted-foreground">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Serviços informados
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {servicePreview.map(slug => (
              <li key={slug} className="max-w-full break-words rounded-lg border border-primary/15 bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary">
                {serviceLabel(slug, services)}
              </li>
            ))}
            {moreServices > 0 && <li className="rounded-lg border border-primary/15 px-2.5 py-1.5 text-xs font-semibold text-primary">+{moreServices} serviços</li>}
            {servicePreview.length === 0 && <li className="text-xs text-muted-foreground">Consulte o perfil para conhecer o atendimento</li>}
          </ul>
        </div>

        {bioPreview && (
          <div className="mt-4 rounded-xl border border-border bg-muted/30 px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Apresentação informada pelo profissional</p>
            <p className="mt-1 break-words text-sm leading-5 text-foreground">{bioPreview}</p>
          </div>
        )}

        <div className="mt-4 space-y-1 text-xs leading-5 text-muted-foreground">
          <p className="font-semibold text-foreground">Cobertura informada</p>
          {t.covers_entire_state === true && t.state_uf && <p>Atendimento declarado em todo o estado de {t.state_uf}.</p>}
          {declaredCities.length > 0 && (
            <p className="break-words">Outros municípios: {declaredCities.map(city => city.name + "/" + city.uf).join(" · ")}
              {moreCities > 0 ? " · +" + moreCities : ""}
            </p>
          )}
          {t.service_radius_km != null && Number.isFinite(t.service_radius_km) && t.service_radius_km >= 0 &&
            <p>Raio de deslocamento informado: {t.service_radius_km} km (não é a distância até você).</p>}
          {declaredCities.length === 0 && !(t.covers_entire_state === true && t.state_uf) && <p>Outros municípios não exibidos neste perfil.</p>}
          <p>{publicServiceModalitySummary(t.service_modalities)}</p>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4 text-sm font-bold text-primary">
          <span className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none">
            Ver perfil completo <ArrowUpRight data-eut-directory-motion-arrow className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
