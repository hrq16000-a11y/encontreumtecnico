import { prepareAdminClientIntent, type ClientState } from "./admin-client-crud-intent";

type Prepared = Extract<ReturnType<typeof prepareAdminClientIntent>, { ok: true }>["value"];
type RpcName = "eut_admin_client_record_get" | "eut_admin_client_record_command";
export type ClientRecordRpc = (name: RpcName, args: Record<string, unknown>) =>
  PromiseLike<{ data: unknown; error: unknown }>;
export type ClientRecord = ClientState & {
  name: string; city: { id: number; name: string; uf: string } | null;
  email: string | null; phone: string | null;
  authUserId: string | null; accountExists: boolean;
};
type Receipt = { id: string; revision: number; active: boolean; archived: boolean };
export type PendingClientCommand = {
  intent: Prepared;
  before: ClientRecord | null;
  receipt?: Receipt;
  commandUncertain?: true;
};
export type ClientCommandOutcome =
  | { kind: "confirmed"; record: ClientRecord }
  | { kind: "rejected"; message: string; reload: boolean }
  | { kind: "uncertain"; pending: PendingClientCommand };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NIL = "00000000-0000-0000-0000-000000000000";
const validId = (id: unknown): id is string => typeof id === "string" && UUID.test(id) && id !== NIL;
const validRevision = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 1;
const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const code = (error: unknown) => object(error)?.["code"];
const textOrNull = (v: unknown, limit: number): v is string | null =>
  v === null || (typeof v === "string" && v.length > 0 && v.length <= limit);

/** A linked ficha is nested under its exact account, never matched by contact or name. */
export function linkedClientRecord(value: unknown): ClientRecord | null {
  const row = object(value);
  if (!row || !validId(row["auth_user_id"]) || row["user_key"] !== 'account:' + row["auth_user_id"]) return null;
  const nested = object(row["linked_client"]);
  if (!nested || !validId(nested["record_id"])) return null;
  const record = parseClientRecord(nested, nested["record_id"]);
  return record && record.authUserId === row["auth_user_id"] && record.accountExists ? record : null;
}

/** List actions require exact manual identity; names/phones never identify a record. */
export function manualClientId(value: unknown): string | null {
  const row = object(value);
  if (row && 'linked_client' in row) return linkedClientRecord(row)?.recordId ?? null;
  if (!row || typeof row["record_key"] !== "string" || !row["record_key"].startsWith("client-record:"))
    return null;
  const id = row["record_key"].slice("client-record:".length);
  return validId(id) && row["user_key"] === row["record_key"] && row["auth_user_id"] === null &&
    row["origin"] === "manual" && Array.isArray(row["roles"]) && row["roles"].length === 1 &&
    row["roles"][0] === "cliente" && validRevision(row["revision"]) ? id : null;
}

/** Exact read projection. Reject incomplete or contradictory server responses. */
export function parseClientRecord(value: unknown, expectedId: string): ClientRecord | null {
  const row = object(value);
  if (!row || !validId(expectedId) || row["record_id"] !== expectedId ||
    row["record_key"] !== "client-record:" + expectedId || row["role"] !== "cliente" ||
    row["origin"] !== "manual" || (row["auth_user_id"] !== null && !validId(row["auth_user_id"])) || !validRevision(row["revision"]) ||
    typeof row["name"] !== "string" || row["name"].trim().length < 3 || row["name"].length > 120 ||
    typeof row["admin_active"] !== "boolean" || typeof row["archived"] !== "boolean" ||
    typeof row["contact_restricted"] !== "boolean" || (row["archived"] && row["admin_active"]) ||
    !textOrNull(row["email"], 254) || !textOrNull(row["phone"], 14) ||
    (row["phone"] !== null && !/^\+55[1-9]{2}[2-9][0-9]{7,8}$/.test(row["phone"]))) return null;
  // A1.2 readback has no account flags; A1.6 requires both when an association exists.
  if (row["auth_user_id"] === null) {
    if ((row["account_exists"] !== undefined && row["account_exists"] !== false) ||
        (row["account_restricted"] !== undefined && row["account_restricted"] !== false)) return null;
  } else if (typeof row["account_exists"] !== "boolean" || typeof row["account_restricted"] !== "boolean" ||
      (row["account_exists"] === false && row["account_restricted"] !== true)) return null;
  let city: ClientRecord["city"] = null;
  if (row["city_ibge_id"] === null) {
    if (row["city"] !== null || row["uf"] !== null) return null;
  } else {
    if (typeof row["city_ibge_id"] !== "number" || !Number.isSafeInteger(row["city_ibge_id"]) ||
      row["city_ibge_id"] <= 0 || typeof row["city"] !== "string" || !row["city"].trim() ||
      typeof row["uf"] !== "string" || !/^[A-Z]{2}$/.test(row["uf"])) return null;
    city = { id: row["city_ibge_id"], name: row["city"], uf: row["uf"] };
  }
  return {
    recordId: expectedId, revision: row["revision"], name: row["name"], city,
    email: row["email"], phone: row["phone"], active: row["admin_active"], archived: row["archived"],
    contactRestricted: row["contact_restricted"],
    authUserId: row["auth_user_id"] as string | null,
    accountExists: row["account_exists"] === true,
    accountRestricted: row["account_restricted"] === true,
  };
}

export async function readClientRecord(rpc: ClientRecordRpc, id: string): Promise<ClientRecord | null> {
  if (!validId(id)) return null;
  try {
    const { data, error } = await rpc("eut_admin_client_record_get", { _record_id: id });
    return error ? null : parseClientRecord(data, id);
  } catch { return null; }
}

/** A read-only capability probe; NIL cannot be created by the command RPC. */
export async function canCreateClientRecord(rpc: ClientRecordRpc): Promise<boolean> {
  try {
    const { data, error } = await rpc("eut_admin_client_record_get", { _record_id: NIL });
    return data == null && code(error) === "P0002";
  } catch { return false; }
}

function parseReceipt(value: unknown, pending: PendingClientCommand): Receipt | null {
  const row = object(value);
  const { intent, before } = pending;
  if (!row || !validId(row["record_id"]) || row["record_key"] !== "client-record:" + row["record_id"] ||
    (intent.recordId !== null && row["record_id"] !== intent.recordId) ||
    !validRevision(row["revision"]) || row["revision"] !== (intent.expectedRevision ?? 0) + 1 ||
    typeof row["admin_active"] !== "boolean" || typeof row["archived"] !== "boolean" ||
    typeof row["idempotent"] !== "boolean" || row["created"] !== (intent.action === "create") ||
    (row["archived"] && row["admin_active"])) return null;
  const active = row["admin_active"], archived = row["archived"];
  switch (intent.action) {
    case "create": if (!active || archived || before) return null; break;
    case "update": if (!before || active !== before.active || archived !== before.archived) return null; break;
    case "suspend": if (active || archived) return null; break;
    case "reactivate": if (!active || archived) return null; break;
    case "archive": if (active || !archived) return null; break;
    case "restore": if (archived) return null; break;
  }
  return { id: row["record_id"], revision: row["revision"], active, archived };
}

function matchesReadback(record: ClientRecord, receipt: Receipt, pending: PendingClientCommand): boolean {
  if (record.recordId !== receipt.id || record.revision !== receipt.revision ||
    record.active !== receipt.active || record.archived !== receipt.archived) return false;
  const { intent, before } = pending;
  if (record.authUserId !== (before?.authUserId ?? null)) return false;
  const f = intent.fields;
  if (record.name !== (f ? f.name : before?.name) ||
    (record.city?.id ?? null) !== (f ? f.cityId : before?.city?.id ?? null)) return false;
  const expectedContact = (change: { kind: string; value?: string } | undefined, prior: string | null) =>
    change?.kind === "replace" ? change.value : change?.kind === "remove" ? null : prior;
  return record.email === expectedContact(f?.email, before?.email ?? null) &&
    record.phone === expectedContact(f?.phone, before?.phone ?? null);
}

function definitiveError(error: unknown): ClientCommandOutcome | null {
  // Only known transaction rejection codes may release the frozen command.
  // Never echo PostgREST error messages: they may contain private contacts.
  switch (code(error)) {
    case "PGRST202": case "42883":
      return { kind: "rejected", reload: true, message: "API administrativa indisponível. Nenhuma gravação confirmada." };
    case "42501":
      return { kind: "rejected", reload: true, message: "Permissão insuficiente ou restrição ativa. Recarregue a ficha." };
    case "PT409": case "40001": case "P0002":
      return { kind: "rejected", reload: true, message: "Ficha ou revisão divergente. Recarregue antes de editar." };
    case "23505":
      return { kind: "rejected", reload: true, message: "Conflito de identidade ou contato. Revise os cadastros antes de repetir." };
    case "22023":
      return { kind: "rejected", reload: true, message: "Validação do servidor recusou a operação. Recarregue a ficha." };
    default: return null;
  }
}

/**
 * When the command response is lost, replay only the same immutable intent/key.
 * Once the receipt is known, never send the mutation again: only read its UUID.
 * A matching server read-back is the sole success condition.
 */
export async function executeClientCommand(rpc: ClientRecordRpc, pending: PendingClientCommand): Promise<ClientCommandOutcome> {
  let receipt = pending.receipt;
  const { intent } = pending;
  if (!receipt) {
    try {
      const { data, error } = await rpc("eut_admin_client_record_command", {
        _request_id: intent.requestId, _action: intent.action, _record_id: intent.recordId,
        _expected_revision: intent.expectedRevision, _fields: intent.fields, _reason: intent.reason,
      });
      if (error) {
        const rejected = definitiveError(error);
        return rejected && !pending.commandUncertain ? rejected : { kind: "uncertain", pending: { ...pending, commandUncertain: true } };
      }
      receipt = parseReceipt(data, pending) ?? undefined;
    } catch { return { kind: "uncertain", pending: { ...pending, commandUncertain: true } }; }
    if (!receipt) return { kind: "uncertain", pending: { ...pending, commandUncertain: true } };
  }
  const next: PendingClientCommand = { ...pending, receipt };
  const record = await readClientRecord(rpc, receipt.id);
  return record && matchesReadback(record, receipt, next)
    ? { kind: "confirmed", record }
    : { kind: "uncertain", pending: next };
}
