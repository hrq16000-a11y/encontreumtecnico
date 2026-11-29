import { profilesInCity, type GraphCatalog } from "@/lib/public-seo-graph";

/** Count only the eligible, deduplicated graph's exact IBGE city-base match.
 * The directory may additionally return people with declared coverage elsewhere;
 * these figures do not claim coverage, proximity or availability.
 */
export function homeRegionalCounts(graph: GraphCatalog, uf: string, citySlug: string) {
  const city = graph.cities.find(item => item.uf === uf && item.slug === citySlug);
  if (!city) return null;
  const activeSlugs = new Set(graph.categories.map(item => item.slug));
  const counts = new Map<string, number>();
  for (const profile of profilesInCity(graph, uf, citySlug)) {
    for (const slug of new Set(profile.specialties ?? [])) {
      if (activeSlugs.has(slug)) counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }
  return { city: city.name, uf: city.uf, total: city.count,
    categories: [...counts].map(([slug, count]) => ({ slug, count })) };
}
