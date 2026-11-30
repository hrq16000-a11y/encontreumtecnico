// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as vm from "node:vm";
import { buildAssistanceLead } from "./assistance-intent";
import { buildLocalTriageDossier } from "./problem-triage-local";
import { CRM_SHEETS_HEADER, CRM_SHEETS_PATH, handleCrmSheetsPull, projectCrmSheetRow, type CrmContact } from "./crm-sheets-pull.server";

const id = "00000000-0000-4000-8000-000000000001";
const at = "2026-11-29T10:00:00.000Z";
const now = new Date("2026-11-29T11:00:00.000Z");
const secret = "a".repeat(64);
const env = { EUT_CRM_SHEETS_PULL_ENABLED: "true", EUT_CRM_SHEETS_PULL_TOKEN: secret,
  EUT_CRM_SHEETS_MIN_CREATED_AT: "2026-11-29T09:00:00.000Z", VERCEL_ENV: "production" };
const lead = buildAssistanceLead({ mode: "managed", name: "Pessoa sintética", email: "", whatsapp: "(41) 99999-1234",
  service: "Informática", when: "Hoje", problem: "=HYPERLINK(\"https://example.test\")\nNotebook não liga.",
  city: "Curitiba", uf: "PR", neighborhood: "Centro", cityIbgeId: 4106902, locationSource: "ip",
  technicianName: "Privado não projetado", technicianId: id, sourcePath: "/contato",
  attribution: {sourcePath: "/contato", placement: "contextual-cta", utmCampaign: "eut-campanha"},
})!;
const row: CrmContact = { ...lead, id, created_at: at, updated_at: at, status: "nova" };
const request = (body: unknown = {}, token = secret, url = "https://www.encontreumtecnico.com.br" + CRM_SHEETS_PATH, method = "POST") =>
  new Request(url, { method, headers: {authorization: "Bearer " + token, "content-type": "application/json"},
    ...(method === "POST" ? {body: JSON.stringify(body)} : {}) });

describe("CRM Sheets R3 — projection and gated server handler", () => {
  it("uses only the known guided contract, structured Whatsapp and canonical origin without delivery claims", () => {
    const projected = projectCrmSheetRow(row)!;
    expect(projected).toHaveLength(CRM_SHEETS_HEADER.length);
    expect(projected.slice(4, 7)).toEqual(["/contato · contextual-cta", "Pedido registrado", "Informática"]);
    expect(projected.slice(8, 18)).toEqual(["Hoje", "4106902", "Curitiba", "PR", "Centro", "ip", "+5541999991234", "", "Pessoa sintética", ""]);
    expect(projected.slice(18)).toEqual(["nova", "", "", "", "", ""]);
    expect(projected[7]).toContain("Notebook não liga");
    expect(projected.join()).not.toContain("Privado não projetado");
    expect(projected.join()).not.toContain("eut-campanha");
    expect(projectCrmSheetRow({...row, message:"Contato legado que não tem contrato conhecido"})).toBeNull();
  });
  it("omits apparent contact data in free text and refuses invented city data", () => {
    const message = row.message.replace("Notebook não liga.", "Notebook não liga. 41 99999-1234 contato@example.test 123.456.789-00")
      .replace("Centro · Curitiba · PR", "Rua 123 · Curitiba · PR");
    const projected = projectCrmSheetRow({...row,message})!;
    expect(projected[7]).not.toContain("99999-1234");
    expect(projected[7]).not.toContain("contato@example.test");
    expect(projected[7]).not.toContain("123.456.789-00");
    expect(projected[12]).toBe("");
  });
  it("projects the complete canonical triage dossier, including the final step beyond 1,400 characters", () => {
    const problem = ("Notebook não liga. " + "Relato sintético recorrente. ".repeat(40)).slice(0, 850) +
      " Senha: segredo-sintetico; Rua Exemplo, 123; cartão 4111 1111 1111 1111; contato@example.test; 123.456.789-00; 41 99999-1234.";
    const dossier = buildLocalTriageDossier(problem);
    const prepared = buildAssistanceLead({
      mode: "managed", name: "Pessoa sintética", email: "", whatsapp: "(41) 99999-1234",
      service: "Informática", when: "A combinar", problem, city: "Curitiba", uf: "PR", neighborhood: "",
      cityIbgeId: 4106902, locationSource: "context", sourcePath: "/",
      triageDossier: dossier,
      modalityGuidance: "A equipe confirma coleta e entrega ou suporte remoto após revisar o equipamento e o relato informado.",
    });
    expect(prepared).toBeTruthy();
    expect(Array.from(prepared!.message).length).toBeLessThanOrEqual(3000);
    const projected = projectCrmSheetRow({ ...row, ...prepared! })!;
    expect(projected).toHaveLength(CRM_SHEETS_HEADER.length);
    expect(projected[7].length).toBeGreaterThan(1400);
    for (const field of [
      "Dossiê inicial da triagem (orientativo):", "Resumo: " + dossier.summary,
      "Equipamento identificado: Notebook", "Sintomas relatados:",
      "Urgência: A combinar — não informado", "Modalidade orientativa:",
      "Próximo passo: " + dossier.nextStep,
    ]) expect(projected[7]).toContain(field);
    expect(projected[7]).not.toMatch(/segredo-sintetico|Rua Exemplo|4111 1111 1111 1111|contato@example\.test|123\.456\.789-00|99999-1234|Status: contato|Contexto interno do CRM/);
    expect(projected[14]).toBe("+5541999991234");
    expect(projected[20]).toBe("");
  });
  it("rejects messages beyond the canonical 3,000-code-point bound instead of exporting a partial dossier", () => {
    const message = row.message.replace("Notebook não liga.", "a".repeat(3001));
    expect(projectCrmSheetRow({ ...row, message })).toBeNull();
  });
  it("is invisible and never queries the database when disabled, unconfigured, preview, unauthenticated or wrong method", async () => {
    const load = vi.fn(async () => [row]);
    for (const [req, settings] of [
      [request(), {...env,EUT_CRM_SHEETS_PULL_ENABLED:"false"}],
      [request(), {...env,EUT_CRM_SHEETS_MIN_CREATED_AT:undefined}],
      [request(), {...env,VERCEL_ENV:"preview"}],
      [request({}, "b".repeat(64)),env],
      [request({}, secret, "https://preview.example.test" + CRM_SHEETS_PATH),env],
      [request({}, secret, "https://www.encontreumtecnico.com.br" + CRM_SHEETS_PATH,"GET"),env],
    ] as const) {
      const res = await handleCrmSheetsPull(req, settings, load, now);
      expect(res.status).toBe(404); expect(res.headers.get("cache-control")).toContain("no-store");
    }
    expect(load).not.toHaveBeenCalled();
  });
  it("bounds and authorizes one page, keeps a stable cutoff and excludes invalid legacy rows", async () => {
    const sample = Array.from({length:101}, (_,i)=>({...row,id:"00000000-0000-4000-8000-"+String(i+1).padStart(12,"0")}));
    sample[1].message = "Legacy excluded";
    const load = vi.fn(async () => sample);
    const res = await handleCrmSheetsPull(request(),env,load,now);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(load).toHaveBeenCalledWith({from:env.EUT_CRM_SHEETS_MIN_CREATED_AT,asOf:now.toISOString(),afterId:null,limit:101});
    expect(data.rows).toHaveLength(99); expect(data.skipped).toBe(1);
    expect(data.nextAfterId).toBe(sample[99].id);
    expect(data.asOf).toBe(now.toISOString());
    expect((await handleCrmSheetsPull(request({afterId:id}),env,load,now)).status).toBe(400);
    expect((await handleCrmSheetsPull(request({extra:"private"}),env,load,now)).status).toBe(400);
  });
  it("returns an opaque error instead of leaking source errors", async () => {
    const res = await handleCrmSheetsPull(request(),env,async()=>{throw Error("secret test data");},now);
    expect(res.status).toBe(503); expect(await res.text()).not.toContain("secret");
  });
});

const script = readFileSync(resolve(process.cwd(), "docs/integrations/eut-crm-sheets/Code.gs"), "utf8");
function scriptHarness() {
  const cells = new Map<number, string[]>();
  const properties = new Map([["EUT_CRM_ENABLED","true"],["EUT_SPREADSHEET_ID","x".repeat(40)],["EUT_CRM_PULL_TOKEN",secret]]);
  const writes: Array<{valueInputOption:string,data:Array<{range:string,values:string[][]}>}> = [];
  let failAfterWriting = false;
  let lockAvailable = true;
  let responseStatus = 200;
  let clock = now.getTime();
  class ScriptDate extends Date {
    constructor() { super(clock); }
    static now() { return clock; }
  }
  const setFail = () => {failAfterWriting=true;};
  const source = {rows:[projectCrmSheetRow(row)!],nextAfterId:null,ok:true,version:1,asOf:now.toISOString(),skipped:0};
  const fetcher = vi.fn(() => ({getResponseCode:()=>responseStatus,getContentText:()=>JSON.stringify(source)}));
  const context = vm.createContext({
    Date: ScriptDate,
    Sheets: {Spreadsheets: {
      get:()=>({sheets:[{properties:{title:"Solicitações",sheetId:1,gridProperties:{rowCount:1000,columnCount:26}}}]}),
      Values: {
        get: (_id:string, range:string) => range.includes("A1:X1") ? {values:[CRM_SHEETS_HEADER]} :
          {values:Array.from({length:Math.max(1,...cells.keys())-1},(_,i)=>cells.get(i+2) || [])},
        batchUpdate: (payload:typeof writes[number]) => {
          writes.push(payload);
          for (const d of payload.data) cells.set(Number(d.range.match(/!A(\d+):/)?.[1]),d.values[0]);
          if (failAfterWriting) {failAfterWriting=false; throw Error("uncertain synthetic response");}
          return {totalUpdatedRows:payload.data.length};
        },
        update:()=>({}),
      },
    }},
    UrlFetchApp:{fetch:fetcher},
    PropertiesService:{getScriptProperties:()=>({
      getProperty:(k:string)=>properties.get(k)??null,
      setProperty:(k:string,v:string)=>properties.set(k,v),
      deleteProperty:(k:string)=>properties.delete(k),
    })},
    LockService:{getScriptLock:()=>({tryLock:()=>lockAvailable,releaseLock:()=>{}})},
  });
  vm.runInContext(script,context);
  return {context,cells,properties,writes,source,setFail,fetcher,blockLock:()=>{lockAvailable=false;},
    setResponseStatus:(status:number)=>{responseStatus=status;}, advance:(minutes:number)=>{clock+=minutes*60000;},
    time:()=>clock, run:()=>vm.runInContext("syncEutCrm()",context)};
}
describe("bound Apps Script — retry, idempotency and RAW", () => {
  it("reconciles a lost write acknowledgement without append/duplicate and preserves literal formula text", () => {
    const h = scriptHarness();
    h.setFail(); h.run();
    expect(h.properties.get("EUT_CRM_LAST_ERROR")).toBe("SHEET_WRITE");
    expect(h.cells.size).toBe(1);
    h.run(); // blocked until the retry time, even if the trigger/manual call fires
    expect(h.fetcher).toHaveBeenCalledTimes(1);
    h.advance(5); h.run();
    expect(h.cells.size).toBe(1); expect(h.writes).toHaveLength(1);
    expect(h.writes[0].valueInputOption).toBe("RAW");
    expect(h.cells.get(2)?.[7]).toContain("=HYPERLINK");
    expect(h.properties.has("EUT_CRM_LAST_ERROR")).toBe(false);
    expect(h.fetcher.mock.calls).toHaveLength(2);
  });
  it("updates the same UUID when status changes and refuses ambiguous sheet IDs", () => {
    const h = scriptHarness(); h.run();
    h.source.rows=[projectCrmSheetRow({...row,status:"respondida",updated_at:now.toISOString()})!]; h.run();
    expect(h.cells.size).toBe(1); expect(h.cells.get(2)?.[18]).toBe("respondida");
    h.cells.set(3,h.cells.get(2)!);
    h.run(); expect(h.properties.get("EUT_CRM_LAST_ERROR")).toBe("SHEET_HEADER");
    expect(h.writes).toHaveLength(2);
  });
  it("persists exponential retry cooldown, caps frequency at 60 minutes and resets on success", () => {
    const h = scriptHarness();
    h.setResponseStatus(503);
    const delays = [5, 10, 20, 40, 60, 60];
    for (const [index, delay] of delays.entries()) {
      h.run();
      expect(h.fetcher).toHaveBeenCalledTimes(index + 1);
      expect(JSON.parse(h.properties.get("EUT_CRM_RETRY")!)).toEqual({
        failures: Math.min(index + 1, 5), notBefore: h.time() + delay * 60000,
      });
      expect(h.properties.get("EUT_CRM_LAST_ERROR")).toBe("PORTAL_READ");
      expect(h.writes).toHaveLength(0);
      h.advance(delay - 1); h.run();
      expect(h.fetcher).toHaveBeenCalledTimes(index + 1);
      h.advance(1);
    }
    h.setResponseStatus(200); h.run();
    expect(h.fetcher).toHaveBeenCalledTimes(7);
    expect(h.cells.size).toBe(1);
    expect(h.properties.has("EUT_CRM_RETRY")).toBe(false);
    expect(h.properties.has("EUT_CRM_LAST_ERROR")).toBe(false);
  });
  it("fails closed on invalid persisted retry state without contacting the portal", () => {
    const h = scriptHarness();
    h.properties.set("EUT_CRM_RETRY", '{"failures":999,"notBefore":0}');
    h.run();
    expect(h.fetcher).not.toHaveBeenCalled();
    expect(h.properties.get("EUT_CRM_LAST_ERROR")).toBe("RETRY_STATE");
    expect(JSON.parse(h.properties.get("EUT_CRM_RETRY")!)).toEqual({failures:1,notBefore:h.time()+5*60000});
  });
  it("does not read the portal when disabled or another process holds the lock", () => {
    const h=scriptHarness(); h.properties.set("EUT_CRM_ENABLED","false"); h.run();
    expect(h.fetcher).not.toHaveBeenCalled();
    h.properties.set("EUT_CRM_ENABLED","true"); h.blockLock(); h.run();
    expect(h.fetcher).not.toHaveBeenCalled();
  });
});
