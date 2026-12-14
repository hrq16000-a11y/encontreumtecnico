import { BRAZIL_STATES } from "@/lib/service-taxonomy";
import { safeNeighborhood, placeKey, isBroadRegionalLabel } from "@/lib/location-labels";
import type { RegionalSuggestion } from "@/lib/regional-suggestion";

export type ServiceLocality = Omit<RegionalSuggestion, "source"> & { source: "manual" | "gps" | "ip" };
const KEY = "eut-service-locality-v1";
const TTL = 6 * 60 * 60 * 1000;
export const SERVICE_LOCALITY_CHANGED = "eut-service-locality-changed";
const storage = () => typeof window === "undefined" ? null : window.sessionStorage;

function valid(value: ServiceLocality): ServiceLocality | null {
  if (!value || typeof value.city !== "string" || !/^[\p{L}\p{M} .'-]{2,80}$/u.test(value.city) ||
      isBroadRegionalLabel(value.city) || !BRAZIL_STATES.some(code => code === value.uf) ||
      !["manual", "gps", "ip"].includes(value.source)) return null;
  return { city: value.city.trim(), uf: value.uf,
    neighborhood: value.source !== "ip" && typeof value.neighborhood === "string" && /^[\p{L}\p{M}\p{N} .'/-]{0,80}$/u.test(value.neighborhood)
      ? safeNeighborhood(value.neighborhood, value.city) : "",
    source: value.source };
}

/** Session-only location correction; no raw IP, carrier identifier, coordinates or street address. */
export function readServiceLocality(target?: Storage, now = Date.now()): ServiceLocality | null {
  try {
    const raw = (target ?? storage())?.getItem(KEY);
    if (!raw) return null;
    const item = JSON.parse(raw) as ServiceLocality & { savedAt: number };
    if (!Number.isFinite(item.savedAt) || item.savedAt > now + 60_000 || now - item.savedAt > TTL) return null;
    return valid(item);
  } catch { return null; }
}

export function rememberServiceLocality(area: ServiceLocality, target?: Storage, now = Date.now()) {
  try {
    const normalized = valid(area);
    if (!normalized || normalized.source === "ip") return false;
    (target ?? storage())?.setItem(KEY, JSON.stringify({ ...normalized, savedAt: now }));
    if (!target && typeof window !== "undefined") window.dispatchEvent(new Event(SERVICE_LOCALITY_CHANGED));
    return true;
  } catch { return false; }
}

export type LocalityOption = { id: number; name: string; uf: string };

const matchKey = (value: string) => placeKey(value).replace(/[^a-z0-9]/g, "");

/** Never guess across homonyms. Exact name (or name/UF) is auto-selected;
 * partial names are suggestions, and only disambiguation needs a choice. */
export function exactMunicipality(options: readonly LocalityOption[], query: string): LocalityOption | null {
  const key = matchKey(query);
  if (!key) return null;
  const matches = options.filter(option => matchKey(option.name) === key || matchKey(option.name + "/" + option.uf) === key);
  return matches.length === 1 ? matches[0]! : null;
}

/** A GeoIP/session locality is usable only after the city/UF pair matches the official IBGE catalogue. */
export function resolveCanonicalServiceLocality(
  area: ServiceLocality,
  options: readonly LocalityOption[],
): ServiceLocality | null {
  const match = exactMunicipality(options, area.city + "/" + area.uf);
  return match ? { ...area, city: match.name, uf: match.uf, neighborhood: area.source === "ip" ? "" : area.neighborhood } : null;
}
