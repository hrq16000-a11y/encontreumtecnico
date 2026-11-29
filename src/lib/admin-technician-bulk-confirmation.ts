const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
