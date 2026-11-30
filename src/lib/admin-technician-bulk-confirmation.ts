const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Correlation only: individual server audit events remain authoritative.
// Encode all UUID bits in a digit-free alphabet so the existing contact guard
// cannot mistake a generated reference for a telephone number.
const BULK_REFERENCE_ALPHABET = "cdefghijklmnpqrx";
const BULK_REFERENCE = /^[cdefghijklmnpqrx]{32}$/;
const BULK_REASON_MAX = 400;
const BULK_REFERENCE_SUFFIX_LENGTH = " [lote: ]".length + 32;

export function technicianBulkReference(uuid: string): string {
  if (!UUID.test(uuid)) throw new Error("invalid_bulk_reference");
  return uuid.replace(/-/g, "").toLowerCase().split("")
    .map((digit) => BULK_REFERENCE_ALPHABET[Number.parseInt(digit, 16)]).join("");
}

export function technicianBulkReasonFits(reason: string): boolean {
  return reason.trim().length + BULK_REFERENCE_SUFFIX_LENGTH <= BULK_REASON_MAX;
}

export function technicianBulkAuditReason(reason: string, reference: string): string {
  if (!BULK_REFERENCE.test(reference) || !technicianBulkReasonFits(reason))
    throw new Error("invalid_bulk_audit_reason");
  return reason.trim() + " [lote: " + reference + "]";
}

export function confirmedTechnicianRegistryImportResult(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return result["ok"] === true &&
    result["created"] === true &&
    result["idempotent"] === false &&
    typeof result["technician_id"] === "string" &&
    UUID.test(result["technician_id"]) &&
    typeof result["updated_at"] === "string" &&
    Number.isFinite(Date.parse(result["updated_at"])) &&
    result["admin_active"] === true;
}

export type LegacyTechnicianBulkAction = "arquivar" | "restaurar";

export function confirmedLegacyTechnicianBulkAction(
  value: unknown,
  action: LegacyTechnicianBulkAction,
): boolean {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return result["updated"] === 1 &&
    result["action"] === action &&
    result["published"] === false;
}

export type TechnicianBulkState =
  | "pending" | "not_applicable" | "write_unconfirmed" | "read_unconfirmed" | "confirmed";
export type TechnicianBulkOutcome = { key: string; name: string; state: TechnicianBulkState };
export type TechnicianBulkTarget = { key: string; name: string; eligible: boolean };

/**
 * Process a frozen selection once, sequentially, and never retry writes.
 * A successful mutation response alone is not proof of the persisted state.
 */
export async function executeTechnicianBulk<T extends TechnicianBulkTarget>(
  targets: readonly T[],
  write: (target: T) => Promise<() => Promise<boolean>>,
  onProgress: (outcomes: TechnicianBulkOutcome[]) => void,
): Promise<TechnicianBulkOutcome[]> {
  const outcomes: TechnicianBulkOutcome[] = targets.map(({ key, name, eligible }) =>
    ({ key, name, state: eligible ? "pending" : "not_applicable" }));
  const emit = () => onProgress(outcomes.map((item) => ({ ...item })));
  emit();
  for (const [index, target] of targets.entries()) {
    if (!target.eligible) continue;
    let state: TechnicianBulkState = "write_unconfirmed";
    try {
      const verify = await write(target);
      state = "read_unconfirmed";
      if (await verify()) state = "confirmed";
    } catch {
      // A request may have committed even if its response is lost. Never
      // render raw database errors or retry an uncertain request.
    }
    outcomes[index] = { key: target.key, name: target.name, state };
    emit();
  }
  return outcomes;
}

type RegistryReadback = {
  technician_id?: unknown;
  source_id?: unknown;
  origin?: unknown;
  archived?: unknown;
  admin_active?: unknown;
  updated_at?: unknown;
};

/** Existing list RPC: bounded pages and exact ID, never a same-name match. */
export async function verifyTechnicianRegistryBulk(
  readPage: (offset: number) => Promise<unknown>,
  expected: { id: string; sourceId: string; origin: string; archived: boolean; active: boolean; revision: string },
  verifyFields?: (row: unknown) => boolean,
): Promise<boolean> {
  if (!UUID.test(expected.id) || !expected.revision || !Number.isFinite(Date.parse(expected.revision))) return false;
  for (let offset = 0; offset <= 100_000; offset += 100) {
    const page = await readPage(offset);
    if (!Array.isArray(page) || page.length > 100) return false;
    const row = page.find((item): item is RegistryReadback => Boolean(item && typeof item === "object" &&
      item.technician_id === expected.id));
    if (row) return row.source_id === expected.sourceId && row.origin === expected.origin &&
      row.archived === expected.archived && row.admin_active === expected.active &&
      row.updated_at === expected.revision && (!verifyFields || verifyFields(row));
    if (page.length < 100) return false;
  }
  return false;
}
