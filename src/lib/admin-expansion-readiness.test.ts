import { describe, expect, it } from "vitest";
import { completeCatalogSnapshot, expansionReadiness } from "./admin-expansion-readiness";
import { TECHNICAL_EXPANSION, EXPANSION_SERVICES } from "./technical-expansion";

const categories = [...TECHNICAL_EXPANSION.map(({slug,label}) => ({slug,label,active:true})), {slug:"impressoras",label:"Impressoras",active:true}];
const services = EXPANSION_SERVICES.map(({slug,label,categorySlug}) => ({slug,label,category_slug:categorySlug,active:true}));
const summary = (cs = categories, ss = services) => expansionReadiness(cs, ss);

describe("Revisão de ativação E2 pelo catálogo persistido", () => {
  it("conta somente cinco novas famílias e 26 serviços ativos e na família correta", () => {
    expect(summary()).toMatchObject({activeFamilies:5,familyTotal:5,activeServices:26,serviceTotal:26,conflicts:0});
  });
  it("não conta serviço ativo com pai oculto ou ausente", () => {
    const inactive = categories.map(c => c.slug === "tvs-e-monitores" ? {...c,active:false} : c);
    expect(summary(inactive)).toMatchObject({activeFamilies:4,activeServices:23});
    expect(summary(inactive).families[0]!.entries[0]!.state).toBe("blocked");
    expect(summary(categories.filter(c=>c.slug!=="tvs-e-monitores")).activeServices).toBe(23);
  });
  it("detecta slug de serviço registrado na família errada, sem contá-lo ou recriá-lo", () => {
    const wrong = services.map(s=>s.slug===services[0]!.slug ? {...s,category_slug:"impressoras"}:s);
    const result=summary(categories,wrong);
    expect(result).toMatchObject({activeServices:25,conflicts:1});
    expect(result.families[0]!.entries[0]!).toMatchObject({state:"conflict",wrongParent:true});
  });
  it("detecta nomes normalizados iguais em slugs diferentes inclusive ocultos", () => {
    const alias={...services[0]!,slug:"tv-legado",label:"  CONSERTO DE TV ",active:false};
    expect(summary(categories,[alias,...services.slice(1)]).families[0]!.entries[0]!).toMatchObject({state:"conflict",row:{slug:"tv-legado"}});
    expect(summary(categories,[...services,alias]).activeServices).toBe(25);
    const cats=[{...categories[0]!,slug:"tv-antiga"},...categories.slice(1)];
    expect(summary(cats)).toMatchObject({activeFamilies:4,activeServices:23,conflicts:1});
  });
  it("diferencia item oculto de item realmente ausente", () => {
    expect(summary(categories,[{...services[0]!,active:false},...services.slice(2)]).families[0]!.entries.slice(0,2).map(e=>e.state)).toEqual(["inactive","missing"]);
  });
  it("não presume ausência a partir de retorno parcial ou falha", () => {
    expect(completeCatalogSnapshot({data:[],count:0,error:null})).toBe(true);
    expect(completeCatalogSnapshot({data:[],count:26,error:null})).toBe(false);
    expect(completeCatalogSnapshot({data:[],count:null,error:null})).toBe(false);
    expect(completeCatalogSnapshot({data:null,count:0,error:{message:"denied"}})).toBe(false);
  });
});
