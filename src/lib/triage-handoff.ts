import type { FreeHelpContext } from "./free-search-help";
import { guideDraftScope } from "./free-search-help";
import { discoveryChoices, rankDiscoverySuggestions } from "./nearby-discovery";
import { placeKey, safeNeighborhood } from "./location-labels";
import { BRAZIL_STATES } from "./service-taxonomy";
import type { TriageResult } from "./problem-triage.functions";
import type { ActiveCategory } from "../hooks/use-active-categories";
import type { ActiveService } from "../hooks/use-active-services";
import type { Municipality } from "../hooks/use-municipalities";

type SuccessfulTriage = Extract<TriageResult, { ok: true }>;
export type TriageHomeArea = { city: string; uf: string; neighborhood?: string; source?: "manual" | "ip" | "gps" };
export type TriageDirectoryContext = {
  especialidade: string; servico: string; cidade: string; uf: string; bairro: string; regiao: string;
  prioridade: "regiao" | "nacional" | ""; modalidade?: string;
};

/** The Home supplies the current area with its source. An explicit different
 * municipality wins, but never inherits another city's UF or neighborhood.
 * A slash-qualified city is accepted as a candidate, not an IBGE assertion. */
export function triageAreaCandidate(result: SuccessfulTriage, description: string, home?: TriageHomeArea): TriageHomeArea {
  const explicit = description.match(/(?:moro\s+em|na\s+cidade\s+de|cidade\s*:|(?:estou|fica|atendimento)\s+em)\s+([\p{L}\p{M} .'-]{2,65}?)\s*\/\s*([A-Z]{2})\b/iu);
  const declaredCity = (explicit?.[1] ?? result.city).trim();
  const declaredUf = explicit?.[2]?.toUpperCase() ?? "";
  const homeUf = BRAZIL_STATES.some(code => code === home?.uf) ? home!.uf : "";
  const source = home?.source;
  const suggested = source === "ip" || source === "gps";
  const sameCity = Boolean(declaredCity && home?.city && placeKey(declaredCity) === placeKey(home.city));
  if (declaredCity && (!sameCity || (suggested && !declaredUf) || (declaredUf && declaredUf !== homeUf))) {
    return { city: declaredCity, uf: BRAZIL_STATES.some(code => code === declaredUf) ? declaredUf : "" };
  }
  if (home?.city && homeUf) return { city: home.city, uf: homeUf,
    neighborhood: suggested ? "" : safeNeighborhood(home.neighborhood, home.city),
    ...(suggested && !declaredUf ? { source } : {}) };
  return { city: declaredCity, uf: "" };
}

/** One active catalogue and the existing IBGE list. A suggested service is
 * offered only when the ranking has a single service in the confirmed category.
 * The visitor confirms by clicking an action; unknown categories stay unknown. */
export function buildTriageHandoff(
  result: SuccessfulTriage, description: string, area: TriageHomeArea,
  categories: readonly ActiveCategory[], services: readonly ActiveService[], municipalities: readonly Municipality[],
) {
  const category = categories.find(item => item.slug === result.category);
  const choices = discoveryChoices(categories, services);
  const ranked = rankDiscoverySuggestions(choices, description, categories, services);
  const specific = ranked.filter(option => option.value.startsWith("service:"));
  const service = category && specific.length === 1 && ranked.every(option =>
    option.value === category.slug || option.value === specific[0]?.value)
    ? services.find(item => "service:" + item.slug === specific[0]?.value && item.category_slug === category.slug)
    : undefined;
  const matches = municipalities.filter(item => item.uf === area.uf && placeKey(item.name) === placeKey(area.city));
  const municipality = matches.length === 1 ? matches[0] : undefined;
  const city = municipality?.name ?? area.city;
  const neighborhood = municipality ? safeNeighborhood(area.neighborhood, municipality.name) : "";
  const approximate = area.source === "ip" || area.source === "gps";
  const scope = category ? guideDraftScope(category.slug) : undefined;
  const context: FreeHelpContext = {
    mode: "managed", placement: "problem-triage", initialProblem: description,
    ...(category ? { categorySlug: category.slug } : {}),
    ...(service ? { serviceSlug: service.slug } : {}),
    ...(scope ? { draftScope: scope } : {}),
    // Leave an approximate location to the existing funnel regional hint so
    // it retains its original IP/GPS disclosure, rather than claiming certainty.
    ...(!approximate && city ? { city } : {}),
    ...(!approximate && area.uf ? { uf: area.uf } : {}),
    ...(neighborhood ? { neighborhood } : {}),
  };
  // Never expose unverified extracted text in directory query parameters.
  // If the declared place is incomplete, allow the visitor to correct it
  // rather than silently replacing it with their approximate IP city.
  const search: TriageDirectoryContext = {
    especialidade: category?.slug ?? "Todas", servico: service?.slug ?? "",
    cidade: municipality?.name ?? "", uf: municipality?.uf ?? "", bairro: neighborhood, regiao: "",
    prioridade: municipality ? "regiao" : area.city ? "nacional" : "",
  };
  return { context, search, label: service?.label ?? category?.label ?? "", municipality };
}
