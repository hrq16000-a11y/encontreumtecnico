import { serviceSlug } from "./service-taxonomy";
import { TECHNICAL_EXPANSION, EXPANSION_IMPRESSORAS } from "./technical-expansion";

type CategoryRow = { slug: string; label: string; active: boolean };
type ServiceRow = CategoryRow & { category_slug: string };
type Match<T> = { state: "missing" | "active" | "inactive" | "conflict"; row?: T | undefined };

/** Stable identifiers are authoritative. A same-name record with another slug
 * requires review, never creation or automatic reassignment. */
function match<T extends CategoryRow>(proposal: {slug: string; label: string}, rows: readonly T[]): Match<T> {
  const exact = rows.filter(row => row.slug === proposal.slug);
  const aliases = rows.filter(row => row.slug !== proposal.slug && serviceSlug(row.label) === serviceSlug(proposal.label));
  if (exact.length > 1 || aliases.length > 0) return { state: "conflict", row: aliases[0] ?? exact[0] };
  if (!exact[0]) return { state: "missing" };
  return { state: exact[0].active ? "active" : "inactive", row: exact[0] };
}

export function expansionReadiness(categories: readonly CategoryRow[], services: readonly ServiceRow[]) {
  const families = [...TECHNICAL_EXPANSION, {
    slug: "impressoras", label: "Impressoras (ampliação)", description: "", displayOrder: 0,
    services: EXPANSION_IMPRESSORAS,
  }].map(proposal => {
    const category = match({...proposal, label: proposal.slug === "impressoras" ? "Impressoras" : proposal.label}, categories);
    const entries = proposal.services.map(entry => {
      const service = match(entry, services);
      const wrongParent = service.row && service.row.category_slug !== entry.categorySlug;
      const state = wrongParent ? "conflict" : service.state === "active" && category.state !== "active" ? "blocked" : service.state;
      return { entry, state, row: service.row, wrongParent: Boolean(wrongParent) };
    });
    return { proposal, category, entries };
  });
  const newFamilies = families.filter(f => f.proposal.slug !== "impressoras");
  const entries = families.flatMap(f => f.entries);
  return {
    families,
    activeFamilies: newFamilies.filter(f => f.category.state === "active").length,
    familyTotal: newFamilies.length,
    activeServices: entries.filter(s => s.state === "active").length,
    serviceTotal: entries.length,
    conflicts: families.filter(f => f.category.state === "conflict").length + entries.filter(s => s.state === "conflict").length,
  };
}

/** PostgREST may truncate a result even if it does not return an error. Do
 * not infer missing records from a partial, denied or unavailable snapshot. */
export function completeCatalogSnapshot(result: {data: readonly unknown[] | null; count: number | null; error: unknown}): boolean {
  return !result.error && Array.isArray(result.data) && result.count === result.data.length;
}
