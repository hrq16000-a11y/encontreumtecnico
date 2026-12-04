import { normalizeAssistanceAttribution, type AssistanceAttribution } from "./assistance-attribution";
import type { AssistanceMode } from "./assistance-intent";
import type { FreeHelpContext } from "./free-search-help";

type DraftOrigin = Pick<FreeHelpContext, "mode" | "service" | "initialProblem" | "city" | "uf" | "neighborhood" | "categorySlug" | "serviceSlug" | "serviceModality">;
const originFields = ["mode", "service", "initialProblem", "city", "uf", "neighborhood", "categorySlug", "serviceSlug", "serviceModality"] as const;

/** Compare the opening intent, not fields the visitor subsequently edited. */
export function assistanceDraftOrigin(context: FreeHelpContext): DraftOrigin {
  const { mode, service, initialProblem, city, uf, neighborhood, categorySlug, serviceSlug, serviceModality } = context;
  return { ...(mode ? { mode } : {}), ...(service ? { service } : {}), ...(initialProblem ? { initialProblem } : {}), ...(city ? { city } : {}), ...(uf ? { uf } : {}), ...(neighborhood ? { neighborhood } : {}), ...(categorySlug ? { categorySlug } : {}), ...(serviceSlug ? { serviceSlug } : {}), ...(serviceModality ? { serviceModality } : {}) };
}

export function matchingAssistanceDraft(draft: AssistanceDraft | null, context: FreeHelpContext): AssistanceDraft | null {
  if (!draft) return null;
  const origin = assistanceDraftOrigin(context);
  if (draft.origin) return originFields.every(field => (draft.origin?.[field] || "") === (origin[field] || "")) ? draft : null;
  // Legacy drafts have no opening intent. Resume scoped drafts, but do not
  // let an unrelated generic draft override an explicitly supplied context.
  if (context.draftScope || context.technicianId) return draft;
  const legacy = { ...draft, initialProblem: draft.problem, categorySlug: undefined, serviceSlug: undefined, serviceModality: undefined };
  if (origin.categorySlug || origin.serviceSlug || origin.serviceModality) return null;
  return originFields.every(field => !origin[field] || !legacy[field] || origin[field] === legacy[field]) ? draft : null;
}

/** A reload-safe draft for the PUBLIC intake wizard only.
 * One tab, 45-minute TTL, scoped to a public technician ID, portal-help intent or service category.
 * Never stores passwords, GPS coordinates, payment data or the consent flag.
 */
export type AssistanceDraft = {
  origin?: DraftOrigin;
  mode: AssistanceMode | null;
  step: number;
  name: string;
  email: string;
  whatsapp?: string;
  requestId?: string;
  submissionUncertain?: boolean;
  attribution?: AssistanceAttribution;
  locationSource?: "context" | "ip" | "gps" | "manual";
  locationEdited?: boolean;
  service: string;
  when: string;
  problem: string;
  city: string;
  uf: string;
  neighborhood: string;
};

const PREFIX = "eut-assistance-unsent-v1:";
const TTL = 45 * 60 * 1000;
const MAX_LEN = 6000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PORTAL_SCOPE = /^portal-((home|contato|lp4)-(geral|privacidade)|lp4-sintoma|home-sintoma)$/;
const SERVICE_SCOPE = /^service-(climatizacao|automacao|cftv|computadores|comunicacoes|eletrica|design-grafico|impressoras|redes|software)$/;
function key(scope?: string): string {
  return PREFIX + (scope && (UUID.test(scope) || PORTAL_SCOPE.test(scope) || SERVICE_SCOPE.test(scope)) ? scope : "general");
}
function getStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try { return typeof window === "undefined" ? null : window.sessionStorage; } catch { return null; }
}
const fields = ["name", "email", "service", "when", "problem", "city", "uf", "neighborhood"] as const;

export function readAssistanceDraft(scope?: string, storage?: Storage, now = Date.now()): AssistanceDraft | null {
  try {
    const raw = getStorage(storage)?.getItem(key(scope));
    if (!raw || raw.length > MAX_LEN) return null;
    const obj = JSON.parse(raw) as AssistanceDraft & { savedAt: number };
    if (typeof obj.savedAt !== "number" || !Number.isFinite(obj.savedAt) ||
        obj.savedAt > now + 60_000 || now - obj.savedAt > TTL ||
        (obj.mode !== null && obj.mode !== "direct" && obj.mode !== "managed") ||
        !Number.isInteger(obj.step) || typeof obj.step !== "number" ||
        obj.step < 0 || obj.step > 2 ||
        fields.some(field => typeof obj[field] !== "string")) return null;
    return {
      ...(obj.origin && typeof obj.origin === "object" && originFields.every(field => obj.origin?.[field] === undefined || typeof obj.origin?.[field] === "string") ? { origin: assistanceDraftOrigin(obj.origin) } : {}),
      mode: obj.mode as AssistanceMode | null,
      step: obj.step,
      name: String(obj.name).slice(0, 100),
      email: String(obj.email).slice(0, 255),
      ...(typeof obj.whatsapp === "string" ? { whatsapp: obj.whatsapp.slice(0, 24) } : {}),
      ...(typeof obj.requestId === "string" && UUID.test(obj.requestId) ? { requestId: obj.requestId } : {}),
      ...(obj.attribution && typeof obj.attribution === "object" ? { attribution: normalizeAssistanceAttribution(obj.attribution) } : {}),
      ...(obj.submissionUncertain === true && typeof obj.requestId === "string" && UUID.test(obj.requestId) ? { submissionUncertain: true } : {}),
      ...(obj.locationSource && ["context", "ip", "gps", "manual"].includes(obj.locationSource) ? { locationSource: obj.locationSource } : {}),
      ...(typeof obj.locationEdited === "boolean" ? { locationEdited: obj.locationEdited } : {}),
      service: String(obj.service).slice(0, 100),
      when: String(obj.when).slice(0, 80),
      problem: String(obj.problem).slice(0, 1400),
      city: String(obj.city).slice(0, 80),
      uf: String(obj.uf).slice(0, 2),
      neighborhood: String(obj.neighborhood).slice(0, 80),
    };
  } catch { return null; }
}

export function saveAssistanceDraft(scope: string | undefined, draft: AssistanceDraft, storage?: Storage, now = Date.now()): boolean {
  try {
    const target = getStorage(storage);
    if (!target) return false;
    const raw = JSON.stringify({ ...draft, savedAt: now });
    if (raw.length > MAX_LEN) return false;
    target.setItem(key(scope), raw);
    return true;
  } catch { return false; }
}

export function clearAssistanceDraft(scope?: string, storage?: Storage): void {
  try { getStorage(storage)?.removeItem(key(scope)); } catch { /* storage unavailable */ }
}

