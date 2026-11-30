import { geographicAreaKey, type OperationalCoverage } from "./operational-coverage";
import { declaredServiceModalities } from "./service-modality-contract";

/**
 * Transparent local relevance: owner-declared coverage and official municipal
 * reference centers, never GPS, residential routes or identity checks.
 * Service/category compatibility is enforced by the caller before ranking.
 */
export type DeclaredArea = { uf: string; cidade: string; bairro: string; operational?: boolean; modalidade?: string };
export type AreaTechnician = {
  state_uf: string | null;
  city: string;
  neighborhood: string | null;
  coverage_cities?: Array<{ id: number; name: string; uf: string }>;
  covers_entire_state?: boolean;
  search_coverage?: OperationalCoverage;
  service_modalities?: unknown;
  online_now: boolean;
  pioneer_bronze?: boolean;
  referral_highlight?: boolean;
};

function normalized(value: string | null | undefined): string {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

/** Use the server's result only for the exact query, never a stale page/LP context. */
function searchCoverage(technician: AreaTechnician, area: DeclaredArea): OperationalCoverage | undefined {
  const result = technician.search_coverage;
  return area.operational && result?.areaKey === geographicAreaKey(area) ? result : undefined;
}

export function localMatchLevel(technician: AreaTechnician, area: DeclaredArea): 0 | 1 | 2 | 3 {
  const coverage = searchCoverage(technician, area);
  if (coverage) {
    switch (coverage.kind) {
      case "same-neighborhood": return 3;
      case "base-city": case "declared-city": case "statewide": return 2;
      case "same-state": case "declared-state-city": return 1;
      default: return 0;
    }
  }
  if (area.operational && area.cidade && !coverage) return 0;
  const uf = normalized(area.uf);
  const city = normalized(area.cidade);
  const neighborhood = normalized(area.bairro);
  const stateMatches = Boolean(uf) && normalized(technician.state_uf) === uf;
  // If a UF is given, an identically named municipality in another UF is NOT nearby.
  const baseCityMatches = Boolean(city) && (!uf || stateMatches)
    && normalized(technician.city) === city;
  const declaredCoverageMatches = Boolean(city) &&
    (technician.coverage_cities ?? []).some((covered) =>
      normalized(covered.name) === city && (!uf || normalized(covered.uf) === uf));
  const cityMatches = baseCityMatches || declaredCoverageMatches ||
    (stateMatches && Boolean(city) && technician.covers_entire_state === true);
  // A named extra city must not inherit the base city's neighborhood.
  const neighborhoodMatches = baseCityMatches && Boolean(neighborhood)
    && normalized(technician.neighborhood) === neighborhood;

  if (neighborhoodMatches) return 3;
  if (cityMatches) return 2;
  if (stateMatches) return 1;
  return 0;
}

export function localMatchLabel(technician: AreaTechnician, area: DeclaredArea): string | null {
  const coverage = searchCoverage(technician, area);
  if (coverage) {
    if (area.modalidade === "remote" && localMatchLevel(technician, area) < (area.cidade ? 2 : 1) &&
      declaredServiceModalities(technician.service_modalities).includes("remote")) return "Suporte remoto declarado";
    switch (coverage.kind) {
      case "same-neighborhood": return "Mesmo bairro informado";
      case "base-city": return "Mesma cidade-base informada";
      case "declared-city": return "Cidade atendida declarada";
      case "statewide": return "Atendimento estadual declarado";
      case "radius-reference": return "Raio declarado compatível com referência IBGE";
      case "nearby-reference": return "Cidade-base próxima (referência IBGE)";
      case "same-state": return "Mesmo estado informado";
      case "declared-state-city": return "Município atendido no estado";
      default: return null;
    }
  }
  if (area.operational && area.cidade && !coverage) return null;
  const level = localMatchLevel(technician, area);
  if (level === 3) return "Mesmo bairro informado";
  if (level === 2) {
    const sameUf = !normalized(area.uf) || normalized(technician.state_uf) === normalized(area.uf);
    if (sameUf && normalized(technician.city) === normalized(area.cidade)) return "Mesma cidade-base informada";
    if (sameUf && technician.covers_entire_state === true) return "Atendimento estadual declarado";
    return "Cidade atendida declarada";
  }
  if (level === 1) return "Mesmo estado informado";
  return null;
}

/** Keep nationwide fallbacks visibly separate from the requested municipality.
 * A different municipality in the same UF is never presented as local coverage.
 */
export function groupTechniciansByDeclaredArea<T extends AreaTechnician>(
  technicians: T[], area: DeclaredArea,
): { local: T[]; radius: T[]; nearby: T[]; remote: T[]; sameState: T[]; otherStates: T[] } {
  const local: T[] = [];
  const radius: T[] = [];
  const nearby: T[] = [];
  const remote: T[] = [];
  const sameState: T[] = [];
  const otherStates: T[] = [];
  const hasCity = Boolean(normalized(area.cidade));
  for (const technician of technicians) {
    const coverage = searchCoverage(technician, area);
    // An absent/stale snapshot cannot establish municipal coverage in this mode.
    const level = area.operational && hasCity && !coverage ? 0 : localMatchLevel(technician, area);
    if (level >= (hasCity ? 2 : 1)) local.push(technician);
    else if (area.operational && area.modalidade === "remote" && declaredServiceModalities(technician.service_modalities).includes("remote")) remote.push(technician);
    else if (coverage?.kind === "radius-reference") radius.push(technician);
    else if (coverage?.kind === "nearby-reference") nearby.push(technician);
    else if (level === 1) sameState.push(technician);
    else otherStates.push(technician);
  }
  return { local, radius, nearby, remote, sameState, otherStates };
}

export function rankTechniciansByDeclaredArea<T extends AreaTechnician>(
  technicians: T[],
  area: DeclaredArea,
): T[] {
  // Always sort a copy; original order is server-retrieved recency and is
  // preserved on a tie. Online is a tiebreaker AFTER location relevance.
  const regionalReferralPriority = (technician: T) =>
    Boolean(normalized(area.uf)) &&
    Boolean(technician.referral_highlight) &&
    localMatchLevel(technician, area) >= 1;

  return technicians.map((technician, index) => ({
    technician,
    index,
    locationLevel: (() => {
      const coverage = searchCoverage(technician, area);
      if (!coverage) return localMatchLevel(technician, area) * 3;
      switch (coverage.kind) {
        case "same-neighborhood": return 9;
        case "base-city": case "declared-city": return 6;
        case "statewide": return 5;
        case "radius-reference": return area.modalidade === "remote" ? 0 : 4;
        case "nearby-reference": return area.modalidade === "remote" ? 0 : 3;
        case "same-state": case "declared-state-city": return area.modalidade === "remote" && area.cidade ? 0 : 2;
        default: return 0;
      }
    })(),
    referenceKm: area.modalidade === "remote" ? undefined : searchCoverage(technician, area)?.referenceKm,
  })).sort((a, b) =>
    b.locationLevel - a.locationLevel ||
    (a.referenceKm !== undefined && b.referenceKm !== undefined ? a.referenceKm - b.referenceKm : 0) ||
    Number(b.technician.online_now) - Number(a.technician.online_now) ||
    // Referral benefits are regional only: they never affect national results
    // or candidates outside the requested UF/declared coverage.
    Number(regionalReferralPriority(b.technician)) - Number(regionalReferralPriority(a.technician)) ||
    Number(Boolean(b.technician.pioneer_bronze)) - Number(Boolean(a.technician.pioneer_bronze)) ||
    a.index - b.index
  ).map((item) => item.technician);
}
