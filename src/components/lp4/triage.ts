import { triageLocally } from "@/lib/problem-triage-local";
import { suggestServiceModality } from "@/lib/service-modality-contract";

export const LP4_TRIAGE_MIN = 10;
export const LP4_TRIAGE_MAX = 1000;

type Category = { slug: string; label: string };
export type Lp4Triage =
  | { kind: "known"; category: string; label: string; guidance: string }
  | { kind: "unknown" | "unavailable" | "invalid" };

/** Local, bounded classification. Do not export the description, keywords or parsed location. */
export function analyzeLp4Problem(description: string, categories: readonly Category[], catalogReady: boolean): Lp4Triage {
  const problem = description.trim();
  if (problem.length < LP4_TRIAGE_MIN || problem.length > LP4_TRIAGE_MAX) return { kind: "invalid" };
  if (!catalogReady || !categories.length) return { kind: "unavailable" };

  const normalized = problem.replace(/ar[-‐‑–]condicionado/gi, "ar condicionado");
  const result = triageLocally(normalized);
  const category = categories.find(item => item.slug === result.category && result.category !== "Todas");
  if (!category) return { kind: "unknown" };

  // Installed systems call for on-site assessment, even when an item has no power.
  const installed = ["cftv", "eletrica", "climatizacao", "automacao"].includes(category.slug);
  return {
    kind: "known",
    category: category.slug,
    label: category.label,
    guidance: suggestServiceModality(category.slug, installed ? "" : normalized),
  };
}
