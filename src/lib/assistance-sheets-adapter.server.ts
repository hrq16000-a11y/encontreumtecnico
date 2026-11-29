/**
 * STAGED — not imported by routes, UI, jobs or any production execution path.
 * Requires a separately reviewed server identity, private destination, explicit
 * metadata-only approval, persisted source and an exclusive durable worker lease.
 * Never log credentials, raw sheet values, visitor contact or message bodies.
 */
export const ASSISTANCE_SHEETS_HEADERS = [
  "ID do pedido", "Projeto", "Criado em", "Atualizado em", "Origem/CTA", "Etapa",
  "Serviço", "Descrição", "Urgência", "Município IBGE", "Município", "UF", "Bairro",
  "Fonte da região", "WhatsApp do visitante", "E-mail (opcional)", "Nome",
  "Consentimento/versão", "Situação do pedido", "WhatsApp aberto em",
  "Recebimento confirmado", "Sincronização", "Último erro", "Referência privada de evidência",
] as const;
const PROJECT = "encontreumtecnico";
const TITLE = "Solicitações";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ROWS = 1000;
type Status = "nova" | "respondida" | "arquivada";
type Metadata = { id: string; created_at: string; updated_at: string; status: Status };
type ValueRange = { range: string; values: string[][] };
type Plan =
  | { status: "blocked"; reason: "source" | "sheet_schema" | "duplicate_protocol" | "capacity" | "stale" }
  | { status: "no_change"; row: number }
  | { status: "write"; row: number; valueInputOption: "RAW"; data: ValueRange[] };
type Env = Record<string, string | undefined>;
type Outcome =
  | { status: "disabled" }
  | { status: "blocked"; reason: "configuration" | "credential" | "lease" | "source" | "sheet_schema" | "duplicate_protocol" | "capacity" | "stale" }
  | { status: "read_failed" }
  | { status: "write_uncertain" }
  | { status: "verified" | "no_change" };

/** Only the four allowlisted DB fields. No parsing of free text or visitor contact. */
function metadata(raw: unknown): Metadata | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const id = record["id"], created = record["created_at"], updated = record["updated_at"], status = record["status"];
  const date = (v: unknown): v is string => typeof v === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(v) && Number.isFinite(Date.parse(v));
  if (typeof id !== "string" || !UUID.test(id) || !date(created) || !date(updated) ||
    Date.parse(updated) < Date.parse(created) || (status !== "nova" && status !== "respondida" && status !== "arquivada")) return null;
  return { id: id.toLowerCase(), created_at: new Date(created).toISOString(), updated_at: new Date(updated).toISOString(), status };
}

const blank = (value: unknown) => value === "" || value == null;
const sheetRange = (range: string) => "'" + TITLE + "'!" + range;

/** A bounded upsert, never append blindly or overwrite the operator's other cells.
 * Call only with complete FORMULA-rendered rows A:Z, including the exact header.
 */
export function planAssistanceSheetUpsert(raw: unknown, rows: unknown, capacity: number): Plan {
  const lead = metadata(raw);
  if (!lead) return { status: "blocked", reason: "source" };
  if (!Number.isSafeInteger(capacity) || capacity < 2 || capacity > MAX_ROWS ||
    !Array.isArray(rows) || rows.length > capacity || !Array.isArray(rows[0])) return { status: "blocked", reason: "sheet_schema" };
  const headers = rows[0] as unknown[];
  if (!ASSISTANCE_SHEETS_HEADERS.every((v, i) => headers[i] === v) ||
    headers.slice(ASSISTANCE_SHEETS_HEADERS.length).some(v => !blank(v))) return { status: "blocked", reason: "sheet_schema" };
  const seen = new Set<string>();
  let lastUsed = 1;
  let match = 0;
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length > 26) return { status: "blocked", reason: "sheet_schema" };
    if (row.every(blank)) continue;
    const id = row[0];
    if (typeof id !== "string" || !UUID.test(id) || row[1] !== PROJECT) return { status: "blocked", reason: "sheet_schema" };
    const key = id.toLowerCase();
    if (seen.has(key)) return { status: "blocked", reason: "duplicate_protocol" };
    seen.add(key);
    lastUsed = i + 1;
    if (key === lead.id) match = i + 1;
  }
  const row = match || lastUsed + 1;
  if (row > capacity) return { status: "blocked", reason: "capacity" };
  if (match) {
    const existing = rows[row - 1] as unknown[];
    const existingCreated = existing[2], existingUpdated = existing[3];
    if (!blank(existingCreated) && (typeof existingCreated !== "string" ||
      Date.parse(existingCreated) !== Date.parse(lead.created_at))) return { status: "blocked", reason: "sheet_schema" };
    if (!blank(existingUpdated) && (typeof existingUpdated !== "string" || !Number.isFinite(Date.parse(existingUpdated)))) return { status: "blocked", reason: "sheet_schema" };
    if (typeof existingUpdated === "string" && Date.parse(existingUpdated) > Date.parse(lead.updated_at)) return { status: "blocked", reason: "stale" };
    if (existing[0] === lead.id && existing[1] === PROJECT && existing[2] === lead.created_at &&
      existing[3] === lead.updated_at && existing[5] === "Persistido no portal" && existing[18] === lead.status) return { status: "no_change", row };
  }
  return {
    status: "write", row, valueInputOption: "RAW",
    data: [
      { range: sheetRange("A" + row + ":D" + row), values: [[lead.id, PROJECT, lead.created_at, lead.updated_at]] },
      { range: sheetRange("F" + row), values: [["Persistido no portal"]] },
      { range: sheetRange("S" + row), values: [[lead.status]] },
    ],
  };
}

/** No caller is wired. Callbacks must come from the future server worker, not client input.
 * The lease must be exclusive across processes; bool is a check by the lease provider,
 * not a lock implementation. A write with an ambiguous outcome requires reconciliation,
 * not automatic replay or reassignment to another protocol.
 */
export async function syncAssistanceSheetMetadata(
  env: Env, requestId: string, deps: {
    readPersistedMetadata: (id: string) => Promise<unknown>;
    getScopedAccessToken: () => Promise<string>;
    verifyExclusiveLease: () => Promise<boolean>;
    fetcher: typeof fetch;
  },
): Promise<Outcome> {
  if (env["EUT_CRM_SHEETS_ENABLED"] !== "true") return { status: "disabled" };
  const id = env["EUT_CRM_SHEETS_SPREADSHEET_ID"] ?? "";
  const tabId = env["EUT_CRM_SHEETS_TAB_ID"] ?? "";
  if (env["EUT_CRM_SHEETS_APPROVED_TRANSFER"] !== "metadata-only-v1" ||
    !/^[a-zA-Z0-9_-]{20,100}$/.test(id) || !/^\d{1,10}$/.test(tabId) ||
    !Number.isSafeInteger(Number(tabId)) || !UUID.test(requestId)) return { status: "blocked", reason: "configuration" };
  const leased = async () => { try { return await deps.verifyExclusiveLease() === true; } catch { return false; } };
  if (!await leased()) return { status: "blocked", reason: "lease" };
  let lead: Metadata | null;
  try { lead = metadata(await deps.readPersistedMetadata(requestId.toLowerCase())); } catch { return { status: "blocked", reason: "source" }; }
  if (!lead || lead.id !== requestId.toLowerCase()) return { status: "blocked", reason: "source" };
  let token: string;
  try { token = await deps.getScopedAccessToken(); } catch { return { status: "blocked", reason: "credential" }; }
  if (typeof token !== "string" || token.length < 10 || token.length > 4096 || /\s/.test(token)) return { status: "blocked", reason: "credential" };
  const base = "https://sheets.googleapis.com/v4/spreadsheets/" + id;
  const call = (path: string, body?: { valueInputOption: "RAW"; data: ValueRange[] }) =>
    deps.fetcher(base + path, {
      method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
    });
  let capacity: number;
  let valuesPath: string;
  let rows: unknown;
  try {
    const response = await call("?fields=spreadsheetId,sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)) )".replaceAll(" ", ""));
    if (!response.ok) return { status: "read_failed" };
    const info = await response.json() as { spreadsheetId?: string; sheets?: { properties?: { sheetId?: number; title?: string; gridProperties?: { rowCount?: number; columnCount?: number } } }[] };
    const matches = Array.isArray(info?.sheets) ? info.sheets.filter(s => s?.properties?.sheetId === Number(tabId) && s.properties.title === TITLE) : [];
    const grid = matches[0]?.properties?.gridProperties;
    if (info?.spreadsheetId !== id || matches.length !== 1 || !grid || grid.columnCount !== 26 ||
      !Number.isSafeInteger(grid.rowCount) || grid.rowCount! < 2 || grid.rowCount! > MAX_ROWS) return { status: "blocked", reason: "sheet_schema" };
    capacity = grid.rowCount!;
    valuesPath = "/values/" + encodeURIComponent(sheetRange("A1:Z" + capacity)) + "?valueRenderOption=FORMULA&majorDimension=ROWS";
    const read = await call(valuesPath);
    if (!read.ok) return { status: "read_failed" };
    rows = (await read.json() as { values?: unknown }).values;
  } catch { return { status: "read_failed" }; }
  const plan = planAssistanceSheetUpsert(lead, rows, capacity);
  if (plan.status === "blocked") return plan;
  if (!await leased()) return { status: "blocked", reason: "lease" };
  if (plan.status === "no_change") return { status: "no_change" };
  try {
    const write = await call("/values:batchUpdate", { valueInputOption: plan.valueInputOption, data: plan.data });
    // Any non-OK, timeout, failed verification or lost lease is conservatively uncertain.
    if (!write.ok) return { status: "write_uncertain" };
    const written = await call(valuesPath);
    if (!written.ok || !await leased()) return { status: "write_uncertain" };
    const confirmed = planAssistanceSheetUpsert(lead, (await written.json() as { values?: unknown }).values, capacity);
    return confirmed.status === "no_change" && confirmed.row === plan.row ? { status: "verified" } : { status: "write_uncertain" };
  } catch { return { status: "write_uncertain" }; }
}
