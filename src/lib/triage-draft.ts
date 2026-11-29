import { expansionCategorySlug } from "./technical-expansion";
import { categorySlug } from "./problem-triage-local";
import type { TriageDirectoryContext } from "./triage-handoff";

const directoryFields = ["especialidade", "servico", "cidade", "uf", "bairro", "regiao", "prioridade", "modalidade"] as const;
function directorySnapshot(input: unknown): TriageDirectoryContext | undefined {
  if (!input || typeof input !== "object") return undefined;
  const candidate = input as Record<string, unknown>;
  if (directoryFields.some(field => field !== "modalidade" && typeof candidate[field] !== "string")) return undefined;
  if (directoryFields.some(field => { const value = candidate[field]; return typeof value === "string" && value.length > 120; })) return undefined;
  if (candidate["prioridade"] !== "" && candidate["prioridade"] !== "regiao" && candidate["prioridade"] !== "nacional") return undefined;
  if (candidate["modalidade"] !== undefined && typeof candidate["modalidade"] !== "string") return undefined;
  return {
    especialidade: candidate["especialidade"] as string, servico: candidate["servico"] as string,
    cidade: candidate["cidade"] as string, uf: candidate["uf"] as string,
    bairro: candidate["bairro"] as string, regiao: candidate["regiao"] as string,
    prioridade: candidate["prioridade"], modalidade: (candidate["modalidade"] as string | undefined) || "",
  };
}

const KEY = "eut-triage-draft-v1";
const MAX_AGE_MS = 30 * 60 * 1000;

export type TriageDraft = {
  description: string;
  category: string;
  city: string;
  region: string;
  savedAt: number;
  directory?: TriageDirectoryContext;
};

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

// Same-tab, short-lived and never sent without a later explicit form submission.
export function saveTriageDraft(value: Omit<TriageDraft, "savedAt">): boolean {
  const target = storage();
  const description = value.description.trim().slice(0, 1000);
  if (!target || description.length < 10) return false;
  try {
    const directory = directorySnapshot(value.directory);
    target.setItem(KEY, JSON.stringify({
      description,
      category: value.category === "Todas" ? "Todas" : categorySlug(value.category) ?? expansionCategorySlug(value.category) ?? "Todas",
      city: value.city.trim().slice(0, 80),
      region: value.region.trim().slice(0, 120),
      savedAt: Date.now(),
      ...(directory ? { directory } : {}),
    } satisfies TriageDraft));
    return true;
  } catch {
    return false;
  }
}

function readTriageDraft(consume: boolean): TriageDraft | null {
  const target = storage();
  if (!target) return null;
  try {
    const raw = target.getItem(KEY);
    if (consume) target.removeItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<TriageDraft>;
    if (typeof value.savedAt !== "number" || !Number.isFinite(value.savedAt) ||
        value.savedAt > Date.now() + 60_000 || Date.now() - value.savedAt > MAX_AGE_MS ||
        typeof value.description !== "string" || value.description.trim().length < 10 ||
        value.description.length > 1000 || typeof value.city !== "string" ||
        typeof value.region !== "string" || typeof value.category !== "string") return null;
    const directory = directorySnapshot(value.directory);
    return {
      description: value.description,
      category: value.category === "Todas" ? "Todas" : categorySlug(value.category) ?? expansionCategorySlug(value.category) ?? "Todas",
      city: value.city.slice(0, 80),
      region: value.region.slice(0, 120),
      savedAt: value.savedAt,
      ...(directory ? { directory } : {}),
    };
  } catch {
    return null;
  }
}

export function consumeTriageDraft(): TriageDraft | null {
  return readTriageDraft(true);
}

/** Reuse only a recent, explicit Home handoff with the same confirmed filters.
 * No description in URLs, no legacy LP draft guessing and no private submission. */
export function directoryTriageProblem(search: Record<string, unknown>): string | undefined {
  const draft = readTriageDraft(false);
  if (!draft?.directory) return undefined;
  return directoryFields.every(field => (draft.directory?.[field] ?? "") === (search[field] ?? ""))
    ? draft.description : undefined;
}

/** A new, ordinary Home search is a different intent even if filters match. */
export function clearDirectoryTriageHandoff(): void {
  const draft = readTriageDraft(false);
  if (!draft?.directory) return;
  try {
    const { directory: _directory, ...legacy } = draft;
    storage()?.setItem(KEY, JSON.stringify(legacy));
  } catch { /* The existing draft remains usable for the account flow. */ }
}
