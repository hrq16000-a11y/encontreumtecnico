// Bound to the owner's private spreadsheet. No tokens or spreadsheet IDs in Git.
// Google Sheets Advanced Service v4; single writer, no manual edits to Solicitações.
const EUT_ENDPOINT = "https://www.encontreumtecnico.com.br/api/internal/crm-sheets";
const EUT_TAB = "'Solicitações'";
const EUT_HEADERS = [
  "ID do pedido", "Projeto", "Criado em", "Atualizado em", "Origem/CTA", "Etapa",
  "Serviço", "Descrição", "Urgência", "Município IBGE", "Município", "UF", "Bairro",
  "Fonte da região", "WhatsApp do visitante", "E-mail (opcional)", "Nome", "Consentimento/versão",
  "Situação do pedido", "WhatsApp aberto em", "Recebimento confirmado", "Sincronização",
  "Último erro", "Referência privada de evidência",
];
const EUT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EUT_MAX_ROWS = 20000;
const EUT_RETRY_KEY = "EUT_CRM_RETRY";
const EUT_RETRY_MAX_FAILURES = 5;
const EUT_RETRY_CAP_MINUTES = 60;
function eutConfig(props) {
  if (props.getProperty("EUT_CRM_ENABLED") !== "true") throw Error("DISABLED");
  const id = props.getProperty("EUT_SPREADSHEET_ID") || "";
  const token = props.getProperty("EUT_CRM_PULL_TOKEN") || "";
  if (!/^[a-zA-Z0-9_-]{30,100}$/.test(id) || !/^[0-9a-f]{64}$/i.test(token)) throw Error("CONFIG");
  return {id, token};
}
function eutHeader(id) {
  const values = Sheets.Spreadsheets.Values.get(id, EUT_TAB + "!A1:X1").values || [];
  if (JSON.stringify(values[0] || []) !== JSON.stringify(EUT_HEADERS)) throw Error("HEADER_MISMATCH");
}
function eutGetPage(cfg, checkpoint) {
  const r = UrlFetchApp.fetch(EUT_ENDPOINT, {
    method: "post", contentType: "application/json", headers: {Authorization: "Bearer " + cfg.token},
    payload: JSON.stringify(checkpoint), followRedirects: false, muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw Error("PORTAL_UNAVAILABLE");
  const data = JSON.parse(r.getContentText());
  if (!data || data.ok !== true || data.version !== 1 || !Number.isFinite(Date.parse(data.asOf)) ||
      (checkpoint.asOf && data.asOf !== checkpoint.asOf) ||
      !Array.isArray(data.rows) || data.rows.length > 100 ||
      !Number.isInteger(data.skipped) || data.skipped < 0 ||
      (data.nextAfterId !== null && (!EUT_UUID.test(data.nextAfterId) ||
        (checkpoint.afterId && data.nextAfterId <= checkpoint.afterId)))) throw Error("PAGE_INVALID");
  return data;
}
function eutCellRow(row) {
  if (!Array.isArray(row) || row.length !== 24 || row.some(x => typeof x !== "string") ||
      !EUT_UUID.test(row[0]) || row[1] !== "Encontre um Técnico" ||
      !Number.isFinite(Date.parse(row[2])) || !Number.isFinite(Date.parse(row[3]))) throw Error("ROW_INVALID");
  return row.slice();
}
function eutIndex(existing) {
  if (existing.length > EUT_MAX_ROWS) throw Error("CAPACITY");
  const map = new Map();
  existing.forEach((row, i) => {
    const id = row[0];
    if (!id && row.every(x => x === "" || x == null)) return;
    if (typeof id !== "string" || !EUT_UUID.test(id) || map.has(id)) throw Error("SHEET_ID_CONFLICT");
    map.set(id, {number: i + 2, values: Array.from({length: 24}, (_, n) => String(row[n] ?? ""))});
  });
  return {map, lastRow: existing.length + 1};
}
function eutPlan(index, records, now) {
  const seen = new Set();
  const write = [];
  let lastRow = index.lastRow;
  for (const input of records) {
    const row = eutCellRow(input);
    const id = row[0];
    if (seen.has(id)) throw Error("PAGE_DUPLICATE");
    seen.add(id);
    const old = index.map.get(id);
    // Never replace a newer snapshot with an older retry. No invented sent/received data.
    if (old && Date.parse(old.values[3]) > Date.parse(row[3])) continue;
    row[21] = ""; row[22] = "";
    if (old && old.values.every((v, i) => i === 21 || i === 22 || v === row[i])) continue;
    row[21] = now;
    const number = old ? old.number : ++lastRow;
    if (number - 1 > EUT_MAX_ROWS) throw Error("CAPACITY");
    write.push({id, number, values: row});
  }
  return {write, lastRow};
}
function eutTab(id) {
  const meta = Sheets.Spreadsheets.get(id, {fields: "sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))"});
  const tab = meta.sheets.find(x => x.properties.title === "Solicitações");
  if (!tab || tab.properties.gridProperties.columnCount < 24) throw Error("SHEET_MISSING");
  if (tab.properties.gridProperties.rowCount > EUT_MAX_ROWS + 1) throw Error("CAPACITY");
  return tab.properties;
}
function eutWrite(id, plan) {
  if (!plan.write.length) return;
  const tab = eutTab(id);
  const capacity = tab.gridProperties.rowCount;
  if (plan.lastRow > capacity) Sheets.Spreadsheets.batchUpdate({requests: [{
    appendDimension: {sheetId: tab.sheetId, dimension: "ROWS", length: plan.lastRow - capacity},
  }]}, id);
  const result = Sheets.Spreadsheets.Values.batchUpdate({
    valueInputOption: "RAW",
    data: plan.write.map(x => ({range: EUT_TAB + "!A" + x.number + ":X" + x.number, values: [x.values]})),
  }, id);
  if (result.totalUpdatedRows !== plan.write.length) throw Error("WRITE_UNCONFIRMED");
}
function eutNote(id, status, at, detail) {
  Sheets.Spreadsheets.Values.update({values: [
    ["Estado", status],
    ["Última execução", at],
    ["Detalhe", detail],
  ]}, id, "'Integração'!A8:B10", {valueInputOption: "RAW"});
}
function eutCheckpoint(props) {
  const raw = props.getProperty("EUT_CRM_CHECKPOINT");
  if (!raw) return {asOf: null, afterId: null};
  const value = JSON.parse(raw);
  if (!value.asOf || !Number.isFinite(Date.parse(value.asOf)) || !EUT_UUID.test(value.afterId)) throw Error("CHECKPOINT");
  return value;
}
// Durable, bounded retry frequency. Keep checkpoint and last error separate;
// no request contents, credentials or customer identifiers in retry state.
function eutRetryState(props) {
  const raw = props.getProperty(EUT_RETRY_KEY);
  if (!raw) return {failures: 0, notBefore: 0};
  const state = JSON.parse(raw);
  if (!state || !Number.isInteger(state.failures) || state.failures < 1 ||
      state.failures > EUT_RETRY_MAX_FAILURES || !Number.isSafeInteger(state.notBefore) ||
      state.notBefore < 0) throw Error("RETRY_STATE");
  return state;
}
function eutRecordFailure(props, failures, stage) {
  const count = Math.min(failures + 1, EUT_RETRY_MAX_FAILURES);
  const minutes = Math.min(EUT_RETRY_CAP_MINUTES, 5 * Math.pow(2, count - 1));
  props.setProperty(EUT_RETRY_KEY, JSON.stringify({failures: count, notBefore: Date.now() + minutes * 60000}));
  props.setProperty("EUT_CRM_LAST_ERROR", stage);
}
function eutClearRetry(props) {
  props.deleteProperty(EUT_RETRY_KEY);
  props.deleteProperty("EUT_CRM_LAST_ERROR");
}
/** Trigger only after explicit authorization, review of Google access/retention,
 * endpoint/secret configuration, and isolated test. No destructive row action. */
function syncEutCrm() {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  let cfg;
  let count = 0, skipped = 0, failures = 0;
  let stage = "RETRY_STATE";
  try {
    if (props.getProperty("EUT_CRM_ENABLED") !== "true") return;
    const retry = eutRetryState(props);
    failures = retry.failures;
    if (Date.now() < retry.notBefore) return; // no Google/API calls during cooldown
    stage = "CONFIG";
    cfg = eutConfig(props);
    stage = "SHEET_HEADER";
    eutHeader(cfg.id);
    const capacity = eutTab(cfg.id).gridProperties.rowCount;
    const existing = Sheets.Spreadsheets.Values.get(cfg.id, EUT_TAB + "!A2:X" + capacity,
      {valueRenderOption: "UNFORMATTED_VALUE"}).values || [];
    let index = eutIndex(existing);
    let checkpoint = eutCheckpoint(props);
    // Bounded execution: all pages eventually replay by UUID, even after network uncertainty.
    for (let i = 0; i < 4; i++) {
      stage = "PORTAL_READ";
      const page = eutGetPage(cfg, checkpoint);
      stage = "SHEET_WRITE";
      const plan = eutPlan(index, page.rows, new Date().toISOString());
      eutWrite(cfg.id, plan);
      // Only advance on positive provider acknowledgement; on uncertain writes reread
      // actual sheet next run and update the same UUID rows, not append blindly.
      plan.write.forEach(x => index.map.set(x.id, {number: x.number, values: x.values}));
      index.lastRow = plan.lastRow;
      count += plan.write.length; skipped += page.skipped;
      if (page.nextAfterId === null) {
        props.deleteProperty("EUT_CRM_CHECKPOINT");
        eutNote(cfg.id, "Ciclo concluído", new Date().toISOString(), "Atualizados: " + count + "; omitidos: " + skipped);
        eutClearRetry(props);
        return;
      }
      checkpoint = {asOf: page.asOf, afterId: page.nextAfterId};
      props.setProperty("EUT_CRM_CHECKPOINT", JSON.stringify(checkpoint));
    }
    eutNote(cfg.id, "Ciclo parcial — continuará", new Date().toISOString(), "Atualizados: " + count + "; omitidos: " + skipped);
    eutClearRetry(props);
  } catch (_) {
    // Never include provider errors, request payloads or credentials.
    // The next eligible trigger retries after the durable cooldown.
    eutRecordFailure(props, failures, stage);
    if (cfg) { try { eutNote(cfg.id, "Falha — retentativa controlada", new Date().toISOString(), stage); } catch (_) {} }
  } finally { lock.releaseLock(); }
}
function installEutCrmTrigger() {
  const props = PropertiesService.getScriptProperties();
  const cfg = eutConfig(props);
  eutHeader(cfg.id);
  // Refuse an existing duplicate trigger instead of silently deleting anything.
  const active = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "syncEutCrm");
  if (active.length > 1) throw Error("DUPLICATE_TRIGGERS");
  if (!active.length) ScriptApp.newTrigger("syncEutCrm").timeBased().everyMinutes(5).create();
}
