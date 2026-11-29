import { describe, expect, it } from "vitest";
import { blankPriceDraft, centsToInput, parseBrl, priceWriteArgs, draftFromPriceRecord, priceRecordsSchema, type PriceDraft, type PriceRecord } from "./price-reference-admin";
const id="00000000-0000-4000-8000-000000000001";
const actor="00000000-0000-4000-8000-000000000002";
function valid():PriceDraft{
  return {...blankPriceDraft(),slug:"fixture-preco",title:"Somente fixture",category_slug:"computadores",service_slug:"fixture-service",uf:"PR",municipality_id:"9999999",modality:"onsite_customer",complexity:"unknown",urgency:"standard",amount:{min:"1,20",max:"3,00",reference:"2",unit:"service"},source_org:"Fonte de teste",evidence_ref:"fixture-A",methodology:"Método de teste",source_scope:"Teste isolado",observed_on:"2020-01-01",valid_until:"2099-12-31"};
}
describe("price-reference admin contract",()=>{
  it("converts textual reais into exact cents, including zero and safe integer maximum",()=>{
    expect(parseBrl("0")).toBe(0);expect(parseBrl("1,01")).toBe(101);expect(parseBrl("1.2")).toBe(120);
    expect(parseBrl("90071992547409,91")).toBe(Number.MAX_SAFE_INTEGER);expect(centsToInput(Number.MAX_SAFE_INTEGER)).toBe("90071992547409,91");
    for(const v of ["","-1","1.234,56","1,234","1e3","NaN","90071992547409,92"])expect(()=>parseBrl(v)).toThrow();
  });
  it("uses canonical ids, BRL, null for unknown components and explicit units",()=>{
    const d=valid();d.composition.travel={min:"0",max:"0",reference:"",unit:"km"};
    const args=priceWriteArgs(d,null,"create","Motivo de teste");
    expect(args).toMatchObject({p_reference_id:null,p_expected_revision:0,p_kind:"service",p_slug:"fixture-preco",p_payload:{currency:"BRL",municipality_id:9999999,region_label:null,amount:{min_cents:120,max_cents:300,reference_cents:200,unit:"service"},composition:{labor:null,materials:null,travel:{min_cents:0,max_cents:0,reference_cents:null,unit:"km"}},exposure_intent:false}});
  });
  it("rejects missing catalog, invented municipality representation, inverted range and missing source",()=>{
    for(const patch of [{category_slug:""},{municipality_id:"999"},{amount:{min:"3",max:"1",reference:"",unit:"service"}},{evidence_ref:""},{source_url:"https://example.invalid/?token=x"},{observed_on:"2020-02-30"},{valid_until:"2010-01-01"},{modality:""},{kind:"material",exposure_intent:true}]){
      expect(()=>priceWriteArgs({...valid(),...patch} as PriceDraft,null,"create","Motivo de teste")).toThrow();
    }
  });
  it("persists regional scope without retaining a municipality",()=>{
    const d={...valid(),scope:"region" as const,region_label:"Região de fixture"};
    expect(priceWriteArgs(d,null,"create","Motivo de teste").p_payload).toMatchObject({municipality_id:null,region_label:"Região de fixture"});
  });
  it("round-trips detail and uses revision-specific null payload only for state transitions",()=>{
    const d=valid(),payload=priceWriteArgs(d,null,"create","Motivo de teste").p_payload!;
    const record:PriceRecord={id,kind:"service",slug:d.slug,status:"in_review",revision:2,action:"review",payload,actor_id:actor,created_by:actor,created_at:"2020-01-01T00:00:00Z",changed_at:"2020-01-01T00:00:01Z",reason:"Motivo de teste"};
    expect(priceRecordsSchema.safeParse([record]).success).toBe(true);
    expect(draftFromPriceRecord(record)).toMatchObject({amount:{min:"1,20",max:"3,00",reference:"2,00",unit:"service"},municipality_id:"9999999"});
    expect(priceWriteArgs(d,record,"approve","Motivo de teste")).toEqual({p_reference_id:id,p_expected_revision:2,p_kind:null,p_slug:null,p_action:"approve",p_payload:null,p_reason:"Motivo de teste"});
    expect(()=>priceWriteArgs(d,record,"save","Motivo de teste")).toThrow();
  });
});
