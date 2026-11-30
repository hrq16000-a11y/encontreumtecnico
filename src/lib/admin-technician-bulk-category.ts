/** Add one active catalog classification without replacing any existing field. */
type RegistryCategorySnapshot = {
  technician_id: string;
  source_id: string;
  origin: "manual" | "wordpress" | "guiafix" | "other_import";
  display_name: string;
  city_ibge_id: number | null;
  ddd: string | null;
  region_approx: string | null;
  category_slugs: string[];
  service_slugs: string[];
  admin_active: boolean;
  is_demo: boolean;
  archived: boolean;
  contact_last4: string | null;
  updated_at: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uniqueStrings = (values: unknown): values is string[] =>
  Array.isArray(values) && values.every((item) => typeof item === "string" && item.length > 0) &&
  new Set(values).size === values.length;
const nullableString = (value: unknown): value is string | null => value === null || typeof value === "string";
const sameArray = (a: unknown, b: readonly string[]) =>
  Array.isArray(a) && a.length === b.length && a.every((item, index) => item === b[index]);

export function prepareRegistryCategoryAddition(
  record: RegistryCategorySnapshot | undefined,
  category: string,
  activeCategories: readonly string[],
) {
  if (!record || record.archived !== false || record.is_demo !== false ||
    !["manual", "wordpress", "guiafix", "other_import"].includes(record.origin) ||
    !UUID.test(record.technician_id) || typeof record.source_id !== "string" || !record.source_id ||
    typeof record.updated_at !== "string" || !Number.isFinite(Date.parse(record.updated_at)) ||
    typeof record.display_name !== "string" || record.display_name.trim() !== record.display_name ||
    !record.display_name || typeof record.admin_active !== "boolean" ||
    (record.city_ibge_id !== null && !Number.isSafeInteger(record.city_ibge_id)) ||
    !nullableString(record.ddd) || !nullableString(record.region_approx) || !nullableString(record.contact_last4) ||
    !uniqueStrings(record.category_slugs) || record.category_slugs.length >= 30 ||
    !uniqueStrings(record.service_slugs) || record.service_slugs.length > 64 ||
    !category || !activeCategories.includes(category) ||
    record.category_slugs.includes(category) ||
    !record.category_slugs.every((slug) => activeCategories.includes(slug))) return null;

  const payload = {
    display_name: record.display_name,
    city_ibge_id: record.city_ibge_id,
    ddd: record.ddd,
    region_approx: record.region_approx,
    category_slugs: [...record.category_slugs, category],
    service_slugs: [...record.service_slugs],
    admin_active: record.admin_active,
    is_demo: false,
    phone_action: "keep" as const,
  };
  return {
    id: record.technician_id, sourceId: record.source_id, origin: record.origin,
    revision: record.updated_at, contactLast4: record.contact_last4, payload,
  };
}

export type RegistryCategoryAddition = NonNullable<ReturnType<typeof prepareRegistryCategoryAddition>>;

export function categoryAdditionAuditReason(reason: string, category: string): string {
  return reason.trim() + " — acrescentar categoria " + category;
}

/** Require a truthful update response, not creation, no-op, or another record. */
export function confirmedRegistryCategoryAddition(value: unknown, plan: RegistryCategoryAddition): string | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  const revision = result["updated_at"];
  return result["ok"] === true && result["created"] === false && result["idempotent"] === false &&
    result["technician_id"] === plan.id && result["admin_active"] === plan.payload.admin_active &&
    typeof revision === "string" && Number.isFinite(Date.parse(revision)) && revision !== plan.revision
    ? revision : null;
}

/** Identity/revision/archived/active are checked by the existing exact ID readback. */
export function matchesRegistryCategoryAddition(value: unknown, plan: RegistryCategoryAddition): boolean {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const wanted = plan.payload;
  return row["display_name"] === wanted.display_name && row["city_ibge_id"] === wanted.city_ibge_id &&
    row["ddd"] === wanted.ddd && row["region_approx"] === wanted.region_approx &&
    sameArray(row["category_slugs"], wanted.category_slugs) &&
    sameArray(row["service_slugs"], wanted.service_slugs) &&
    row["is_demo"] === wanted.is_demo && row["contact_last4"] === plan.contactLast4;
}
