import type { TriageDossier } from "./problem-triage-local";
import { captureAssistanceAttribution, type AssistanceAttribution } from "./assistance-attribution";
import { BRAZIL_STATES } from "./service-taxonomy";
import { isServiceModality, type ServiceModality } from "./service-modality-contract";
import type { ServiceCategory } from "./service-catalog";

export type FreeHelpContext = {
  city?: string;
  uf?: string;
  neighborhood?: string;
  service?: string;
  categorySlug?: string;
  serviceSlug?: string;
  serviceModality?: ServiceModality;
  technicianId?: string;
  technicianName?: string;
  mode?: "direct" | "managed";
  guideSlug?: string;
  initialProblem?: string;
  /** Stable public CTA intent, never user-entered text or contact data. */
  draftScope?: `portal-${"home" | "contato" | "lp4"}-${"geral" | "privacidade"}` | "portal-lp4-sintoma" | "portal-home-sintoma" | `service-${ServiceCategory["slug"]}`;
  /** The visitor explicitly started a prepared problem-to-intake handoff. */
  triagePrepared?: boolean;
  triageDossier?: TriageDossier;
  modalityGuidance?: string;
  sourcePath?: string;
  placement?: string;
  attribution?: AssistanceAttribution;
};

const clean = (value: unknown) =>
  typeof value === "string"
    ? value.replace(/[\r\n<>]/g, " ").trim().slice(0, 80)
    : "";

/** Snapshot only allowlisted directory filters, never an arbitrary query or problem text. */
export function contextualFreeHelp(context: FreeHelpContext, pathname: string, search: string): FreeHelpContext {
  const result = { ...context, sourcePath: pathname, placement: clean(context.placement) || "contextual-cta" };
  const attribution = captureAssistanceAttribution(pathname, result.placement, search);
  if (Object.keys(attribution).length) result.attribution = attribution;
  if (pathname !== "/tecnicos") return result;
  const query = new URLSearchParams(search);
  const uf = clean(query.get("uf")).toUpperCase();
  const city = clean(query.get("cidade"));
  const slug = (key: string) => {
    const value = query.get(key) ?? "";
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100 ? value : undefined;
  };
  // Never combine an explicit CTA locality with a different directory locality.
  if (!context.city && !context.uf && BRAZIL_STATES.some(code => code === uf)) {
    result.uf = uf;
    if (city) {
      result.city = city;
      result.neighborhood = context.neighborhood || clean(query.get("bairro"));
    }
  }
  if (!context.service && !context.serviceSlug && !context.categorySlug) {
    const categorySlug = slug("especialidade");
    const serviceSlug = slug("servico");
    if (categorySlug) result.categorySlug = categorySlug;
    if (serviceSlug) result.serviceSlug = serviceSlug;
  }
  const modality = query.get("modalidade");
  if (!context.serviceModality && isServiceModality(modality)) result.serviceModality = modality;
  return result;
}

export function freeHelpCopy(context: FreeHelpContext = {}) {
  const location = [context.neighborhood, context.city, context.uf].map(clean).filter(Boolean).join(" · ");
  const service = clean(context.service);
  return {
    location: location || "sua região",
    subject: "Ajuda gratuita para localizar um técnico",
    message: [
      "Solicito ajuda gratuita para encontrar um técnico pelo portal.",
      "Localidade informada: " + (location || "não informada") + ".",
      "Serviço ou categoria: " + (service || "não informado") + ".",
      "",
      "Detalhes do que preciso: ",
    ].join("\n"),
  };
}

/** Contextual help always enters the existing managed funnel, not a raw phone or email. */
export function portalHelpContext(
  source: "home" | "contato",
  reason: "geral" | "privacidade" = "geral",
): FreeHelpContext {
  const page = source === "home" ? "página inicial" : "página de contato";
  const request = reason === "privacidade"
    ? "Quero ajuda com privacidade ou meus dados pessoais."
    : "Quero ajuda da equipe do portal.";
  return {
    mode: "managed",
    draftScope: `portal-${source}-${reason}`,
    service: "Outro serviço",
    initialProblem: request + " Estou na " + page + " do Encontre um Técnico. ",
  };
}

/** Only canonical categories may become draft keys for guide/service CTAs. */
export function guideDraftScope(category: string): FreeHelpContext["draftScope"] {
  const categories = ["climatizacao", "automacao", "cftv", "computadores", "comunicacoes", "eletrica", "design-grafico", "impressoras", "redes", "software"] as const satisfies readonly ServiceCategory["slug"][];
  const slug = categories.find(item => item === category);
  return slug ? `service-${slug}` : undefined;
}

/** Opens the existing private admin contact form, not a technician contact. */
export function openFreeHelp(context: FreeHelpContext = {}) {
  if (typeof window === "undefined") return;
  // Capture only the origin path: queries, fragments and descriptions never
  // become attribution or analytics. Keep this snapshot during the dialog.
  const detail = { ...context, sourcePath: window.location.pathname,
    placement: clean(context.placement) || "contextual-cta" };
  window.dispatchEvent(new CustomEvent<FreeHelpContext>("eut-open-free-help", { detail }));
}
