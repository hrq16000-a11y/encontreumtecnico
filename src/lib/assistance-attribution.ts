import { isServiceModality } from "./service-modality-contract";

/** Minimal first-opening attribution, private to the service intake.
 * No arbitrary referrer, query, token, ad click ID or user-entered text. */
export type AssistanceAttribution = {
  sourcePath?: string;
  placement?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
};
const SOURCES = new Set(["google", "bing", "facebook", "instagram", "whatsapp", "youtube", "linkedin", "tiktok", "newsletter", "portal", "referral", "direct"]);
const MEDIA = new Set(["cpc", "ppc", "organic", "social", "paid_social", "email", "referral", "display", "direct"]);
const PLACEMENTS = new Set(["contextual-cta", "floating-help", "directory-results", "directory-empty", "problem-triage", "lp4-hero", "lp4-console-sintoma", "lp4-console-busca", "lp4-regional-preview"]);
const PUBLIC_PATH = /^\/(?:|home2|contato|tecnicos(?:\/[a-z0-9-]+)?|tecnico\/[a-z0-9-]+|servicos(?:\/[a-z0-9-]+)?|categorias\/[a-z0-9-]+|cidades\/[a-z0-9-]+\/[a-z0-9-]+|guias(?:\/[a-z0-9-]+)?|cobertura|como-funciona|faq|ecossistema|lp[234])$/i;

export function normalizeAssistanceAttribution(raw: unknown): AssistanceAttribution {
  if (!raw || typeof raw !== "object") return {};
  const input = raw as Record<string, unknown>;
  const value = (key: string) => { const field = input[key]; return typeof field === "string" ? field.trim().toLowerCase() : ""; };
  const sourcePath = value("sourcePath");
  const placement = value("placement");
  const utmSource = value("utmSource");
  const utmMedium = value("utmMedium");
  const utmCampaign = value("utmCampaign");
  // Campaigns: only portal-specific short machine codes, not arbitrary labels,
  // personal strings, tracking IDs or URLs. Unknown values are intentionally omitted.
  return {
    ...(sourcePath.length <= 160 && PUBLIC_PATH.test(sourcePath) ? { sourcePath } : {}),
    ...(PLACEMENTS.has(placement) ? { placement } : {}),
    ...(SOURCES.has(utmSource) ? { utmSource } : {}),
    ...(MEDIA.has(utmMedium) ? { utmMedium } : {}),
    ...(/^eut-[a-z][a-z0-9-]{1,38}$/.test(utmCampaign) && !/\d{5,}/.test(utmCampaign) ? { utmCampaign } : {}),
  };
}

export function captureAssistanceAttribution(path: string, placement: string, search: string): AssistanceAttribution {
  const params = new URLSearchParams(search);
  // Duplicated keys cannot silently determine attribution.
  const one = (key: string) => params.getAll(key).length === 1 ? params.get(key) : null;
  return normalizeAssistanceAttribution({
    sourcePath: path, placement, utmSource: one("utm_source"),
    utmMedium: one("utm_medium"), utmCampaign: one("utm_campaign"),
  });
}

export const CRM_CONTEXT_PREFIX = "Contexto interno do CRM: ";
const canonicSlug = (value: unknown) => typeof value === "string" && value.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : "";

/** One bounded text line appended to the existing private inbox payload.
 * No schema change; explicitly distinguish original modality from actual offer. */
export function assistanceCrmContext(
  attribution: unknown, category: unknown, service: unknown, modality: unknown,
): string {
  const a = normalizeAssistanceAttribution(attribution);
  const categorySlug = canonicSlug(category);
  const serviceSlug = canonicSlug(service);
  const preference = isServiceModality(modality) ? modality : "";
  const fields = [
    a.placement && "CTA=" + a.placement,
    a.utmSource && "utm_source=" + a.utmSource,
    a.utmMedium && "utm_medium=" + a.utmMedium,
    a.utmCampaign && "utm_campaign=" + a.utmCampaign,
    categorySlug && "especialidade=" + categorySlug,
    serviceSlug && "servico=" + serviceSlug,
    preference && "preferencia_na_busca=" + preference,
  ].filter(Boolean);
  return fields.length ? CRM_CONTEXT_PREFIX + fields.join(" · ") : "";
}

/** Handoff shares request details by explicit click, not new CRM attribution. */
export function assistanceWhatsAppDetails(message: string): string {
  const marker = "\n" + CRM_CONTEXT_PREFIX;
  const start = message.lastIndexOf(marker);
  return start >= 0 && !message.slice(start + 1).includes("\n") ? message.slice(0, start) : message;
}

/** Full UUID only; never query a protocol by name, prefix or heuristic. */
export function assistanceProtocol(value: string): string | null {
  const clean = value.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean) ? clean.toLowerCase() : null;
}
