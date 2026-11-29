import { contextualFreeHelp, guideDraftScope, type FreeHelpContext } from "./free-search-help";
import { validMunicipality } from "./service-taxonomy";
import { isValidTechnicianId } from "./technician-id";
import { directoryTriageProblem } from "./triage-draft";

type PublicMatch = {
  routeId: string;
  pathname: string;
  status: string;
  params?: unknown;
  loaderData?: unknown;
};
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? value as Record<string, unknown> : {};
const slug = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 96 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const text = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= 100 && !/[<>\r\n]/.test(value);
const pathKey = (path: string) => path.replace(/\/$/, "") || "/";
const hasService = (context: FreeHelpContext) => Boolean(context.service || context.categorySlug || context.serviceSlug);

/** Resolve exclusively from the current successful public route, never from
 * arbitrary URL text or a previous loader. Explicit CTA selections win.
 * The funnel still validates active catalogue entries and municipality via IBGE. */
export function resolvePublicHelpContext(
  explicit: FreeHelpContext, pathname: string, search: string, match?: PublicMatch,
): FreeHelpContext {
  const path = pathKey(pathname);
  const result = contextualFreeHelp(explicit, path === "/tecnicos" ? path : pathname, search);
  if (path === "/tecnicos") {
    // Only a generic directory CTA may recover the private, exact-filter handoff.
    // Explicit individual/service/locality intents must not inherit another problem.
    if (!explicit.initialProblem && !explicit.technicianId && !explicit.technicianName &&
      !explicit.city && !explicit.uf && !explicit.neighborhood && !hasService(explicit) &&
      !explicit.draftScope && !explicit.serviceModality && explicit.mode !== "direct") {
      const params = new URLSearchParams(search);
      const fields = ["especialidade", "servico", "cidade", "uf", "bairro", "regiao", "prioridade", "modalidade"] as const;
      if (fields.every(field => params.getAll(field).length <= 1)) {
        const filters = Object.fromEntries(fields.map(field => [field, params.get(field) ?? (field === "especialidade" ? "Todas" : "")]));
        const problem = directoryTriageProblem(filters);
        if (problem) {
          result.initialProblem = problem;
          result.mode = "managed";
          const scope = guideDraftScope(filters["especialidade"] ?? "Todas");
          if (scope) result.draftScope = scope;
        }
      }
    }
    return result;
  }
  if (!match || match.status !== "success" || pathKey(match.pathname) !== path ||
      explicit.draftScope?.startsWith("portal-")) return result;

  const data = record(match.loaderData);
  const params = record(match.params);
  if (match.routeId === "/cidades/$uf/$cidade") {
    const { name, uf, slug: citySlug } = record(data["city"]);
    if (!explicit.city && !explicit.uf && !explicit.neighborhood &&
      text(name) && text(uf) && slug(citySlug) &&
      path === "/cidades/" + uf.toLowerCase() + "/" + citySlug &&
      validMunicipality(uf, name)) {
      result.city = name;
      result.uf = uf.toUpperCase();
    }
  } else if (match.routeId === "/categorias/$categoria" || match.routeId === "/servicos/$categoria") {
    // The category graph returns a public canonical slug; the editorial loader
    // only succeeds for a canonical enriched category.
    const category = match.routeId === "/categorias/$categoria" ? record(data["category"])["slug"] : params["categoria"];
    const prefix = match.routeId === "/categorias/$categoria" ? "/categorias/" : "/servicos/";
    if (!hasService(explicit) && slug(category) && path === prefix + category) {
      result.categorySlug = category;
    }
  } else if (match.routeId === "/tecnicos/$tecnicoId") {
    // Only the approved canonical public loader may supply a preference.
    // Never copy the professional's city-base into the customer's location.
    const { public_slug: publicSlug, id, display_name: displayName, specialties } = data;
    if (slug(publicSlug) && path === "/tecnicos/" + publicSlug &&
      typeof id === "string" && isValidTechnicianId(id) && text(displayName) &&
      (!explicit.technicianId || explicit.technicianId === id) &&
      (!explicit.technicianName || explicit.technicianName === displayName)) {
      result.technicianId = id;
      result.technicianName = displayName;
      if (!hasService(explicit) && Array.isArray(specialties) &&
        specialties.length === 1 && slug(specialties[0])) {
        result.categorySlug = specialties[0];
      }
    }
  }
  return result;
}
