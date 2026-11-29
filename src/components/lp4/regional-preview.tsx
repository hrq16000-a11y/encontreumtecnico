import { Link } from "@tanstack/react-router";
import { ArrowUpRight, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TechnicianAvatar } from "@/components/technician-avatar";
import type { useActiveCategories } from "@/hooks/use-active-categories";
import { groupTechniciansByDeclaredArea, localMatchLabel } from "@/lib/technician-local-ranking";
import { listApprovedTechnicians, type PublicTechnician } from "@/lib/technicians.functions";
import { publicServiceModalitySummary, type ServiceModality } from "@/lib/service-modality-contract";
import { openFreeHelp } from "@/lib/free-search-help";

export type RegionalPreviewRequest = {
  filters: { especialidade: string; servico: string; cidade: string; uf: string; bairro: ""; regiao: ""; prioridade: "regiao"; pagina: 1; modalidade: ServiceModality | "" };
  serviceLabel: string;
};

type Result =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; local: PublicTechnician[]; alternatives: boolean };

const MAX_PREVIEW = 3;

/** Read the canonical, already eligible, ranked first directory page only after
 * an explicit visitor request. No separate database query, live-contact data,
 * implied availability or client-side nationwide search. */
export function Lp4RegionalPreview({ request, categories }: {
  request: RegionalPreviewRequest;
  categories: ReturnType<typeof useActiveCategories>["categories"];
}) {
  const { filters, serviceLabel } = request;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>({ state: "loading" });
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    let current = true;
    setResult({ state: "loading" });
    void listApprovedTechnicians({ data: filters }).then(rows => {
      if (!current) return;
      const groups = groupTechniciansByDeclaredArea(rows, filters);
      setResult({ state: "ready", local: groups.local.slice(0, MAX_PREVIEW),
        alternatives: groups.sameState.length > 0 || groups.otherStates.length > 0 });
    }).catch(() => {
      if (current) setResult({ state: "error" });
    });
    return () => { current = false; };
  }, [filters, attempt]);

  const location = filters.cidade + "/" + filters.uf;
  function requestHelp() {
    openFreeHelp({
      city: filters.cidade, uf: filters.uf,
      ...(filters.especialidade !== "Todas" && serviceLabel ? { service: serviceLabel } : {}),
      ...(filters.especialidade !== "Todas" ? { categorySlug: filters.especialidade } : {}),
      ...(filters.servico ? { serviceSlug: filters.servico } : {}),
      ...(filters.modalidade ? { serviceModality: filters.modalidade } : {}),
      draftScope: "portal-lp4-geral", placement: "lp4-regional-preview",
    });
  }

  return <section className="lp4-container lp4-regional-preview" aria-labelledby="lp4-regional-title">
    <div className="lp4-section-heading">
      <div><p className="lp4-kicker"><MapPin size={16} aria-hidden="true" /> Consulta regional</p>
        <h2 id="lp4-regional-title" tabIndex={-1} ref={heading}>Profissionais em {location}</h2></div>
      <p>{serviceLabel || "Todas as especialidades"}. Consulte a cidade-base e a cobertura informada; confirme a disponibilidade e a logística com o profissional.</p>
    </div>
    <div aria-busy={result.state === "loading"}>
      {result.state === "loading" && <p className="lp4-discovery-state" role="status">Consultando perfis públicos elegíveis…</p>}
      {result.state === "error" && <div className="lp4-discovery-state"><p role="alert">Não foi possível consultar a vitrine regional. Nenhum resultado foi presumido.</p>
        <button type="button" className="lp4-preview-link" onClick={() => { setResult({state:"loading"}); setAttempt(n => n + 1); }}>Tentar novamente</button></div>}
      {result.state === "ready" && <>
        {result.local.length ? <>
          <p role="status" className="lp4-preview-note">Prévia de {result.local.length} {result.local.length === 1 ? "perfil associado" : "perfis associados"} à localidade, na ordem do diretório. Não é uma contagem total.</p>
          <ul className="lp4-preview-grid">
            {result.local.map(t => <li key={t.id}>
              <article className="lp4-preview-card">
                <div className="lp4-preview-identity">
                  <TechnicianAvatar name={t.display_name} avatarPath={t.avatar_path} className="h-12 w-12 rounded-xl"/>
                  <div><h3>{t.display_name}</h3><p>Cidade-base: {[t.city, t.state_uf].filter(Boolean).join("/") || "Não informada"}</p></div>
                </div>
                <p className="lp4-preview-match">{localMatchLabel(t, filters)}</p>
                <p>{categories.filter(c => t.specialties.includes(c.slug)).slice(0, 3).map(c => c.label).join(" · ") || "Consulte as especialidades no perfil."}</p>
                <p>{publicServiceModalitySummary(t.service_modalities)}</p>
                <Link to="/tecnicos/$tecnicoId" params={{ tecnicoId: t.public_slug }} className="lp4-preview-link" aria-label={"Ver perfil de " + t.display_name}>Ver perfil <ArrowUpRight size={16} aria-hidden="true"/></Link>
              </article>
            </li>)}
          </ul>
        </> : <p role="status" className="lp4-discovery-state">Nenhum perfil associado à localidade com os filtros informados. Isso não confirma indisponibilidade de atendimento: você pode ajustar a busca ou pedir ajuda.</p>}
        {result.alternatives && <p className="lp4-preview-note">Há alternativas de outras localidades na primeira página do diretório, separadas dos resultados locais. Elas não são cobertura confirmada para {location}.</p>}
      </>}
    </div>
    <div className="lp4-preview-actions">
      <Link to="/tecnicos" search={filters} className="lp4-preview-link">Ver busca completa <ArrowUpRight size={16} aria-hidden="true"/></Link>
      <button type="button" className="lp4-preview-link" aria-haspopup="dialog" onClick={requestHelp}>Pedir ajuda para encontrar um profissional</button>
      <a href="#lp4-busca" className="lp4-preview-link">Alterar filtros</a>
    </div>
  </section>;
}
