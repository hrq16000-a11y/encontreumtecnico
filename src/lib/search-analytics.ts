import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

import { discoveryAnalyticsAllowed } from "./discovery-analytics";
export { analyticsAllowed } from "./discovery-analytics";

export const searchEventSchema = z.object({
  especialidade: z.string().trim().max(80),
  cidade: z.string().trim().max(80),
  regiao: z.string().trim().max(80),
  resultCount: z.number().int().nonnegative(),
});

export function toSearchEvent(input: z.infer<typeof searchEventSchema>) {
  const data = searchEventSchema.parse(input);
  const filters = [
    ...(data.especialidade && data.especialidade !== "Todas" ? ["especialidade"] : []),
    ...(data.cidade ? ["cidade"] : []),
    ...(data.regiao ? ["regiao"] : []),
  ];
  return { category: data.especialidade || "Todas", city: data.cidade, region: data.regiao, filters, result_count: data.resultCount };
}

const officialRegions = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"] as const;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** The older table accepts arbitrary text. Only trusted catalog labels may be
 * persisted now; omit unconfirmed places rather than send a free-text query. */
export function prepareSearchAnalytics(
  search: { especialidade: string; cidade: string; uf: string; regiao: string; pagina: number },
  categories: readonly { slug: string }[],
  municipalities: readonly { name: string; uf: string }[],
  resultCount: number,
): z.infer<typeof searchEventSchema> | null {
  if (search.pagina !== 1) return null;
  const category = search.especialidade === "Todas" || !search.especialidade
    ? "Todas" : categories.find(item => item.slug === search.especialidade)?.slug;
  if (!category) return null;
  const city = municipalities.find(item => item.uf === search.uf && normalize(item.name) === normalize(search.cidade))?.name ?? "";
  const region = officialRegions.find(item => normalize(item) === normalize(search.regiao)) ?? "";
  return { especialidade: category, cidade: city, regiao: region, resultCount };
}

export async function recordSearch(input: z.infer<typeof searchEventSchema>) {
  if (!discoveryAnalyticsAllowed()) return;
  try {
    const { error } = await supabase.from("search_events").insert(toSearchEvent(input));
    if (error) console.error("Não foi possível registrar a busca", error.code);
  } catch { /* Analytics is best effort; do not interrupt the search. */ }
}

export const metricsSchema = z.object({
  total: z.number(),
  categories: z.array(z.object({ label: z.string(), value: z.number() })),
  cities: z.array(z.object({ label: z.string(), value: z.number() })),
  filters: z.array(z.object({ label: z.string(), value: z.number() })),
});