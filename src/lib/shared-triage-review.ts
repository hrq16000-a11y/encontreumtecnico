import { sanitizeTriageForAI } from "./problem-triage-local";
import type { ServiceModality } from "./service-modality-contract";

/** Local review only. Do not send this payload to the shared catalog. */
type Confirmed<T = string> = Readonly<{ value: T; confirmed: boolean }>;
type ConfirmedCity = Readonly<{ city: string; uf: string; ibgeId: number }>;
type Modality = "presencial" | "coleta" | "remoto" | "bancada";
export type SharedTriageInput = {
  service?: Confirmed;
  problem?: Confirmed;
  when?: Confirmed;
  modality?: Confirmed<ServiceModality>;
  location?: Confirmed<ConfirmedCity>;
  neighborhood?: Confirmed;
};
const modalities: Partial<Record<ServiceModality, Modality>> = {
  onsite: "presencial",
  pickup_delivery: "coleta",
  remote: "remoto",
  bench: "bancada",
};
const fallbackUrgency = /^(a combinar|não sei|nao sei|unknown)$/i;
const states = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
const clean = (entry?: Confirmed) => entry?.confirmed === true
  ? entry.value.trim().replace(/\s+/g, " ")
  : "";

export function buildSharedTriageReview(input: SharedTriageInput) {
  const service = clean(input.service);
  const description = sanitizeTriageForAI(clean(input.problem)).trim();
  const statedUrgency = clean(input.when);
  const urgency = fallbackUrgency.test(statedUrgency) ? "" : statedUrgency;
  const modality = input.modality?.confirmed === true &&
      Object.hasOwn(modalities, input.modality.value)
    ? modalities[input.modality.value]
    : undefined;
  // Only a canonical, confirmed municipality emitted by the EUT selector.
  const place = input.location?.confirmed === true ? input.location.value : undefined;
  const uf = place?.uf.toUpperCase();
  const hasPlace = Boolean(place?.city.trim() && uf && states.has(uf) &&
    Number.isSafeInteger(place.ibgeId) && place.ibgeId >= 1000000 && place.ibgeId <= 9999999);
  const onsite = modality === "presencial" || modality === "coleta";
  const city = onsite && hasPlace ? place!.city.trim() : "";
  const neighborhood = city ? clean(input.neighborhood) : "";
  const confirm = (value: string) => ({ value, confirmed: true as const });
  const answers = {
    ...(service ? { service: confirm(service) } : {}),
    ...(description ? { description: confirm(description) } : {}),
    ...(urgency ? { urgency: confirm(urgency) } : {}),
    ...(modality ? { modality: confirm(modality) } : {}),
    ...(city ? { city: confirm(city) } : {}),
    ...(neighborhood ? { neighborhood: confirm(neighborhood) } : {}),
  };
  const missing = [
    ...(["service", "description", "urgency", "modality"] as const).filter((key) => !(key in answers)),
    ...(onsite && !city ? ["city"] : []),
    ...(onsite && !neighborhood ? ["neighborhood"] : []),
  ];
  return { answers, location: city ? { uf: uf!, ibgeId: place!.ibgeId } : undefined, missing, reviewRequired: true as const };
}
