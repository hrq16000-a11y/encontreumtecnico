import { placeKey, isBroadRegionalLabel, safeNeighborhood } from "./location-labels";
import type { LocalityOption } from "./service-locality";

/** Only a complete, explicitly entered Brazilian CEP is a lookup trigger. */
export function postalCodeFromQuery(query: string): string | null {
  const text = query.trim();
  return /^\d{5}-?\d{3}$/.test(text) ? text.replace("-", "") : null;
}

export type PostalCandidate = { city: string; uf: string; municipalityId: number; neighborhood: string };

/** Retain only municipality and neighborhood; discard street, number and raw CEP. */
export function parsePostalCandidate(payload: unknown, requestedCode: string): PostalCandidate | null {
  if (!payload || typeof payload !== "object" || !/^\d{8}$/.test(requestedCode)) return null;
  const data = payload as Record<string, unknown>;
  if (data["erro"] || typeof data["cep"] !== "string" || postalCodeFromQuery(data["cep"]) !== requestedCode ||
      typeof data["ibge"] !== "string" || !/^\d{7}$/.test(data["ibge"]) ||
      typeof data["localidade"] !== "string" || typeof data["uf"] !== "string" ||
      !/^[A-Z]{2}$/.test(data["uf"])) return null;
  const city = data["localidade"].trim();
  if (!/^[\p{L}\p{M} .'-]{2,80}$/u.test(city) || isBroadRegionalLabel(city)) return null;
  const neighborhood = typeof data["bairro"] === "string" && /^[\p{L}\p{M}\p{N} .'/-]{1,80}$/u.test(data["bairro"].trim()) &&
      !isBroadRegionalLabel(data["bairro"]) ? safeNeighborhood(data["bairro"], city) : "";
  return { city, uf: data["uf"], municipalityId: Number(data["ibge"]), neighborhood };
}

/** Match all three identifiers, not just the CEP provider's municipality label. */
export function validatePostalCandidate(candidate: PostalCandidate, municipalities: readonly LocalityOption[]): PostalCandidate | null {
  const matches = municipalities.filter(item => item.id === candidate.municipalityId &&
    item.uf === candidate.uf && placeKey(item.name) === placeKey(candidate.city));
  return matches.length === 1 && matches[0] ? { ...candidate, city: matches[0].name } : null;
}

/** Existing provider. Called only after the explicit CEP is complete; no cache or logging. */
export async function lookupPostalCandidate(code: string, signal: AbortSignal): Promise<PostalCandidate | null> {
  if (!/^\d{8}$/.test(code)) return null;
  const response = await fetch(`https://viacep.com.br/ws/${code}/json/`, {
    cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error("postal-lookup-unavailable");
  return parsePostalCandidate(await response.json(), code);
}
