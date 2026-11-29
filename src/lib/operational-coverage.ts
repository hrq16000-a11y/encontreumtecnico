import { placeKey, safeNeighborhood } from "./location-labels";
import { BRAZIL_STATES } from "./service-taxonomy";

export type GeographicArea = { uf: string; cidade: string; bairro: string };
export type MunicipalityReference = { id: number; name: string; uf: string; latitude?: number; longitude?: number };
export type GeographicTechnician = {
  city: string; state_uf: string | null; neighborhood: string | null;
  coverage_city_ids?: number[]; coverage_cities?: { id: number; name: string; uf: string }[];
  covers_entire_state?: boolean; service_radius_km?: number | null;
};
export type OperationalKind = "same-neighborhood" | "base-city" | "declared-city" | "statewide" |
  "radius-reference" | "nearby-reference" | "same-state" | "declared-state-city" | "other";
export type OperationalCoverage = { areaKey: string; kind: OperationalKind; municipalityId?: number; referenceKm?: number };
/** A discovery heuristic, not a coverage boundary or promised travel distance. */
export const NEARBY_REFERENCE_KM = 50;
export function geographicAreaKey(area: GeographicArea): string {
  return JSON.stringify([placeKey(area.uf), placeKey(area.cidade), placeKey(area.bairro)]);
}
export function exactMunicipality(rows: readonly MunicipalityReference[], area: Pick<GeographicArea, "uf" | "cidade">): MunicipalityReference | null {
  const city = placeKey(area.cidade), uf = area.uf.trim().toUpperCase();
  if (!city || (uf && !BRAZIL_STATES.some(code => code === uf))) return null;
  const matches = rows.filter(row => Number.isInteger(row.id) && row.id >= 1000000 && row.id <= 9999999 &&
    BRAZIL_STATES.some(code => code === row.uf) && (!uf || row.uf === uf) && placeKey(row.name) === city);
  return matches.length === 1 ? matches[0]! : null;
}
export function hasReferenceCoordinates(city: MunicipalityReference | null): city is MunicipalityReference & { latitude: number; longitude: number } {
  return Boolean(city && typeof city.latitude === "number" && Number.isFinite(city.latitude) && city.latitude >= -35 && city.latitude <= 6 &&
    typeof city.longitude === "number" && Number.isFinite(city.longitude) && city.longitude >= -75 && city.longitude <= -30);
}
/** Approximate STRAIGHT-LINE distance of two public municipal references, never GPS or a route. */
export function referenceDistanceKm(a: MunicipalityReference | null, b: MunicipalityReference | null): number | null {
  if (!hasReferenceCoordinates(a) || !hasReferenceCoordinates(b)) return null;
  const rad = (degrees: number) => degrees * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}
/** Evidence must be tied to the requested verified municipality. A radius
 * only yields a reference-based alternative, never confirmed city coverage. */
export function operationalCoverage(
  technician: GeographicTechnician, area: GeographicArea, target: MunicipalityReference | null,
  base: MunicipalityReference | null,
): OperationalCoverage {
  const areaKey = geographicAreaKey(area);
  const sameState = Boolean(area.uf) && placeKey(technician.state_uf) === placeKey(area.uf);
  const evidence = (kind: OperationalKind, referenceKm?: number): OperationalCoverage => ({
    areaKey, kind, ...(target ? { municipalityId: target.id } : {}), ...(referenceKm === undefined ? {} : { referenceKm }),
  });
  if (!area.cidade.trim()) {
    if (sameState) return evidence("same-state");
    if (area.uf && technician.coverage_cities?.some(city => placeKey(city.uf) === placeKey(area.uf))) return evidence("declared-state-city");
    return evidence("other");
  }
  // Even a statewide declaration cannot establish coverage of a fictional or
  // ambiguous city. Missing catalogue rows/coordinates are not fabricated.
  if (!target) return evidence(sameState ? "same-state" : "other");
  const targetState = placeKey(technician.state_uf) === placeKey(target.uf);
  if (targetState && placeKey(technician.city) === placeKey(target.name)) {
    const neighborhood = placeKey(safeNeighborhood(area.bairro, target.name));
    return evidence(neighborhood && placeKey(safeNeighborhood(technician.neighborhood, technician.city)) === neighborhood ? "same-neighborhood" : "base-city");
  }
  if (technician.coverage_city_ids?.includes(target.id)) return evidence("declared-city");
  if (targetState && technician.covers_entire_state === true) return evidence("statewide");
  const distance = base && placeKey(base.uf) === placeKey(technician.state_uf) &&
    placeKey(base.name) === placeKey(technician.city) ? referenceDistanceKm(base, target) : null;
  if (distance !== null) {
    const radius = technician.service_radius_km;
    if (typeof radius === "number" && Number.isFinite(radius) && radius > 0 && radius <= 2000 && distance <= radius)
      return evidence("radius-reference", distance);
    if (distance <= NEARBY_REFERENCE_KM) return evidence("nearby-reference", distance);
  }
  return evidence(sameState ? "same-state" : "other");
}
