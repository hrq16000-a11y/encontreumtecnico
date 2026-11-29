// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ASSISTANCE_SHEETS_HEADERS, planAssistanceSheetUpsert, syncAssistanceSheetMetadata } from "./assistance-sheets-adapter.server";

const protocol = "00000000-0000-4000-8000-000000000001";
const another = "00000000-0000-4000-8000-000000000002";
const contact = { id: protocol, created_at:"2026-11-29T01:23:45+00:00", updated_at:"2026-11-29T01:23:46+00:00", status:"nova",
  name:"PII_SENTINEL", email:"not-exported@example.test", whatsapp_e164:"+5541999999999", message:"=IMPORTXML(\"https://example.test\",\"//x\")" };
const header = [...ASSISTANCE_SHEETS_HEADERS];
const existing = (id = protocol, status = "nova") => {
  const values = Array<string>(24).fill("");
  values.splice(0,4,id,"encontreumtecnico","2026-11-29T01:23:45.000Z","2026-11-29T01:23:46.000Z");
  values[5] = "Persistido no portal"; values[18] = status;
  return values;
};
const approved = { EUT_CRM_SHEETS_ENABLED:"true", EUT_CRM_SHEETS_APPROVED_TRANSFER:"metadata-only-v1",
  EUT_CRM_SHEETS_SPREADSHEET_ID:"synthetic_fixture_spreadsheet_1234", EUT_CRM_SHEETS_TAB_ID:"42" };
const payloads = {
  info:{ spreadsheetId:approved.EUT_CRM_SHEETS_SPREADSHEET_ID, sheets:[{ properties:{
    sheetId:42,title:"Solicitações",gridProperties:{rowCount:1000,columnCount:26} } }] },
  empty:{values:[header]}, confirmed:{values:[header,existing()]},
};
const response = (payload: unknown, ok = true) => ({ok,json:async()=>payload}) as Response;
function fixture(...responses: Response[]) {
  const fetcher=vi.fn(async (_url:string,_init:RequestInit)=>{
    const reply=responses.shift(); if(!reply) throw new Error("fixture exhausted"); return reply;
  });
  return {readPersistedMetadata:vi.fn(async (_id:string)=>contact),
    getScopedAccessToken:vi.fn(async()=>"fake-test-token-no-network"), verifyExclusiveLease:vi.fn(async()=>true),
    fetcher:fetcher as unknown as typeof fetch, spy:fetcher};
}
describe("H4C planner",()=>{
  it("projects only dedicated RAW columns, never personal/free-text fields",()=>{
    const p=planAssistanceSheetUpsert(contact,[header],1000);
    expect(p).toEqual({status:"write",row:2,valueInputOption:"RAW",data:[
      {range:"'Solicitações'!A2:D2",values:[[protocol,"encontreumtecnico","2026-11-29T01:23:45.000Z","2026-11-29T01:23:46.000Z"]]},
      {range:"'Solicitações'!F2",values:[["Persistido no portal"]]},
      {range:"'Solicitações'!S2",values:[["nova"]]}]});
    expect(JSON.stringify(p)).not.toMatch(/PII_SENTINEL|example\.test|5541999|IMPORTXML/);
  });
  it("reconciles existing UUID, preserves manual cells, never reuses a hole",()=>{
    const manual=existing(); manual[7]="manual description"; manual[14]="+5541999999999";
    expect(planAssistanceSheetUpsert(contact,[header,manual],1000)).toEqual({status:"no_change",row:2});
    const p=planAssistanceSheetUpsert({...contact,status:"respondida",updated_at:"2026-11-29T01:25:00Z"},[header,manual],1000);
    expect(p).toMatchObject({status:"write",row:2,data:[{range:"'Solicitações'!A2:D2"},{range:"'Solicitações'!F2"},{range:"'Solicitações'!S2",values:[["respondida"]]}]});
    expect(JSON.stringify(p)).not.toContain("manual description");
    expect(planAssistanceSheetUpsert(contact,[header,[],existing(another)],1000)).toMatchObject({status:"write",row:4});
  });
  it("blocks header drift, duplicates, orphan data, capacity, invalid fields and stale updates",()=>{
    expect(planAssistanceSheetUpsert(contact,[["bad header"]],1000)).toMatchObject({status:"blocked",reason:"sheet_schema"});
    expect(planAssistanceSheetUpsert(contact,[header,existing(),existing()],1000)).toEqual({status:"blocked",reason:"duplicate_protocol"});
    expect(planAssistanceSheetUpsert(contact,[header,["","", "=1+1"]],1000)).toEqual({status:"blocked",reason:"sheet_schema"});
    expect(planAssistanceSheetUpsert(contact,[header,existing(another)],2)).toEqual({status:"blocked",reason:"capacity"});
    expect(planAssistanceSheetUpsert({...contact,status:"enviado"},[header],1000)).toEqual({status:"blocked",reason:"source"});
    expect(planAssistanceSheetUpsert({...contact,id:"=IMPORTXML()"},[header],1000)).toEqual({status:"blocked",reason:"source"});
    expect(planAssistanceSheetUpsert({...contact,updated_at:"2026-11-29T01:23:45Z"},[header,existing()],1000)).toEqual({status:"blocked",reason:"stale"});
  });
});
describe("H4C staged transport, fixtures only",()=>{
  it("no network by default; gates configuration, lease, exact persisted protocol and credential",async()=>{
    const d=fixture();
    expect(await syncAssistanceSheetMetadata({},protocol,d)).toEqual({status:"disabled"});
    expect(await syncAssistanceSheetMetadata({...approved,EUT_CRM_SHEETS_APPROVED_TRANSFER:undefined},protocol,d)).toEqual({status:"blocked",reason:"configuration"});
    expect(d.readPersistedMetadata).not.toHaveBeenCalled();
    d.verifyExclusiveLease.mockResolvedValueOnce(false);
    expect(await syncAssistanceSheetMetadata(approved,protocol,d)).toEqual({status:"blocked",reason:"lease"});
    expect(await syncAssistanceSheetMetadata(approved,another,d)).toEqual({status:"blocked",reason:"source"});
    d.getScopedAccessToken.mockRejectedValueOnce(new Error("secret should never be returned"));
    expect(await syncAssistanceSheetMetadata(approved,protocol,d)).toEqual({status:"blocked",reason:"credential"});
    expect(d.spy).not.toHaveBeenCalled();
  });
  it("writes exact destination, verifies readback, replay no duplicate",async()=>{
    const d=fixture(response(payloads.info),response(payloads.empty),response({}),response(payloads.confirmed));
    expect(await syncAssistanceSheetMetadata(approved,protocol,d)).toEqual({status:"verified"});
    expect(d.spy).toHaveBeenCalledTimes(4);
    expect(d.spy.mock.calls.every(([url])=>url.startsWith("https://sheets.googleapis.com/v4/spreadsheets/synthetic_fixture_spreadsheet_1234"))).toBe(true);
    const body=JSON.parse(d.spy.mock.calls[2]![1].body as string);
    expect(body.valueInputOption).toBe("RAW");
    expect(JSON.stringify(body)).not.toMatch(/PII_SENTINEL|example\.test|5541999|IMPORTXML/);
    const replay=fixture(response(payloads.info),response(payloads.confirmed));
    expect(await syncAssistanceSheetMetadata(approved,protocol,replay)).toEqual({status:"no_change"});
    expect(replay.spy).toHaveBeenCalledTimes(2);
  });
  it("no write in wrong destination or lost lease; no automatic retries on uncertain write",async()=>{
    const wrong=fixture(response({...payloads.info,spreadsheetId:"other"}));
    expect(await syncAssistanceSheetMetadata(approved,protocol,wrong)).toEqual({status:"blocked",reason:"sheet_schema"});
    expect(wrong.spy).toHaveBeenCalledTimes(1);
    const lease=fixture(response(payloads.info),response(payloads.empty)); lease.verifyExclusiveLease.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    expect(await syncAssistanceSheetMetadata(approved,protocol,lease)).toEqual({status:"blocked",reason:"lease"});
    expect(lease.spy).toHaveBeenCalledTimes(2);
    const timeout=fixture(response(payloads.info),response(payloads.empty));
    expect(await syncAssistanceSheetMetadata(approved,protocol,timeout)).toEqual({status:"write_uncertain"});
    expect(timeout.spy).toHaveBeenCalledTimes(3);
    const noReadback=fixture(response(payloads.info),response(payloads.empty),response({}),response(payloads.empty));
    expect(await syncAssistanceSheetMetadata(approved,protocol,noReadback)).toEqual({status:"write_uncertain"});
    expect(noReadback.spy).toHaveBeenCalledTimes(4);
  });
});
