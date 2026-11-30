import { describe, expect, it } from "vitest";
import { prepareRegistryCategoryAddition, confirmedRegistryCategoryAddition, matchesRegistryCategoryAddition, categoryAdditionAuditReason } from "./admin-technician-bulk-category";
import { verifyTechnicianRegistryBulk } from "./admin-technician-bulk-confirmation";
import { canBulkAct } from "./admin-technician-directory-view";

const record = {
  technician_id: "11111111-1111-4111-8111-111111111111",
  source_id: "manual:qa-test", origin: "manual" as const,
  display_name: "QA sintético", city_ibge_id: 4106902, ddd: "41", region_approx: "Curitiba",
  category_slugs: ["computadores"], service_slugs: ["manutencao-pc"],
  admin_active: false, is_demo: false, archived: false, contact_last4: "0000",
  updated_at: "2026-11-30T03:00:00.000Z",
};
const catalog = ["computadores", "impressoras"];
const category = "impressoras";
const plan = prepareRegistryCategoryAddition(record, category, catalog)!;
const revision = "2026-11-30T03:00:01.000Z";
const response = { ok: true, created: false, idempotent: false, technician_id: record.technician_id,
  admin_active: false, updated_at: revision };

describe("A2: acréscimo de categoria em lote", () => {
  it("preserva campos, serviços, inatividade, revisão e contato; acrescenta uma única categoria", () => {
    expect(plan.payload).toEqual({
      display_name: record.display_name, city_ibge_id: record.city_ibge_id, ddd: record.ddd,
      region_approx: record.region_approx, category_slugs: ["computadores", "impressoras"],
      service_slugs: ["manutencao-pc"], admin_active: false, is_demo: false, phone_action: "keep",
    });
    expect(plan.revision).toBe(record.updated_at);
    expect(plan.contactLast4).toBe("0000");
    expect(plan.payload).not.toHaveProperty("phone_e164");
    expect(plan.payload).not.toHaveProperty("contact_suspended");
    expect(plan.payload).not.toHaveProperty("service_modalities");
    expect(record.category_slugs).toEqual(["computadores"]);
    expect(categoryAdditionAuditReason(" QA motivo legítimo ", category)).toBe("QA motivo legítimo — acrescentar categoria impressoras");
  });
  it.each([
    undefined, { ...record, archived: true }, { ...record, is_demo: true },
    { ...record, updated_at: "invalid" }, { ...record, category_slugs: ["computadores", "impressoras"] },
    { ...record, category_slugs: ["inativa"] }, { ...record, service_slugs: ["duplicado", "duplicado"] },
  ])("ignora ficha incompatível sem escrever: %o", (row) => {
    expect(prepareRegistryCategoryAddition(row, category, catalog)).toBeNull();
  });
  it("recusa categoria não ativa, vazia e catálogo indisponível", () => {
    expect(prepareRegistryCategoryAddition(record, "inativa", catalog)).toBeNull();
    expect(prepareRegistryCategoryAddition(record, "", catalog)).toBeNull();
    expect(prepareRegistryCategoryAddition(record, category, [])).toBeNull();
  });
  it("não trata portal ou legado como registro editável", () => {
    expect(canBulkAct({ key:"portal",name:"QA",origin:"portal",portalId:"x",portalStatus:"aprovado" }, "add_category")).toBe(false);
    expect(canBulkAct({ key:"wp",name:"QA",origin:"wordpress",wpPostId:1 }, "add_category")).toBe(false);
    expect(canBulkAct({ key:"reg",name:"QA",origin:"manual",registry:{archived:false,admin_active:false} }, "add_category")).toBe(true);
  });
  it("confirma só resposta de atualização exata e nova revisão", () => {
    expect(confirmedRegistryCategoryAddition(response,plan)).toBe(revision);
    for(const change of [{ created:true }, { idempotent:true }, { admin_active:true }, { technician_id:"other" }, { updated_at:record.updated_at }])
      expect(confirmedRegistryCategoryAddition({ ...response,...change },plan)).toBeNull();
  });
  it("releitura exige categoria persistida e campos preservados, além de ID e revisão", async () => {
    const after = { ...record, category_slugs:plan.payload.category_slugs, updated_at:revision };
    const expected = { id:plan.id, origin:plan.origin, sourceId:plan.sourceId, archived:false, active:false, revision };
    expect(await verifyTechnicianRegistryBulk(async () => [after],expected,(row)=>matchesRegistryCategoryAddition(row,plan))).toBe(true);
    for(const change of [{ category_slugs:["impressoras"] }, { service_slugs:[] },
      { contact_last4:"1234" }, { city_ibge_id:null }, { ddd:null }, { region_approx:null },
      { display_name:"Outro" }, { admin_active:true }, { archived:true }, { updated_at:record.updated_at }]) {
      expect(await verifyTechnicianRegistryBulk(async () => [{...after,...change}],expected,(row)=>matchesRegistryCategoryAddition(row,plan))).toBe(false);
    }
  });
});
