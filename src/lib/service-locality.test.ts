import { describe, expect, it, beforeEach } from "vitest";
import { exactMunicipality, readServiceLocality, rememberServiceLocality, resolveCanonicalServiceLocality } from "./service-locality";
const catalog = [
  {id:4106902,name:"Curitiba",uf:"PR"},
  {id:4205407,name:"Florianópolis",uf:"SC"},
  {id:4108304,name:"Francisco Beltrão",uf:"PR"},
  {id:123,name:"Bom Jesus",uf:"SC"},
  {id:456,name:"Bom Jesus",uf:"RS"},
];
beforeEach(() => sessionStorage.clear());
describe("Contrato universal de localidade", () => {
  it("associa cidade e UF sem uma segunda seleção e sem acentos", () => {
    expect(exactMunicipality(catalog,"Curitiba")).toEqual(catalog[0]);
    expect(exactMunicipality(catalog,"florianopolis")).toEqual(catalog[1]);
    expect(exactMunicipality(catalog,"Francisco Beltrao")).toEqual(catalog[2]);
  });
  it("não escolhe homônimos, aproximações ou bairros por adivinhação", () => {
    expect(exactMunicipality(catalog,"Bom Jesus")).toBeNull();
    expect(exactMunicipality(catalog,"Bom Jesus/RS")).toEqual(catalog[4]);
    expect(exactMunicipality(catalog,"Flori")).toBeNull();
  });
  it("só expõe GeoIP depois de validar cidade e UF no catálogo oficial", () => {
    const area = {city:"Curitiba",uf:"PR",neighborhood:"Centro",source:"ip" as const};
    expect(resolveCanonicalServiceLocality(area,catalog)).toEqual({...area,neighborhood:""});
    expect(resolveCanonicalServiceLocality({...area,uf:"SP"},catalog)).toBeNull();
    expect(resolveCanonicalServiceLocality({...area,city:"Bom Jesus",uf:"RS"},catalog))
      .toEqual({city:"Bom Jesus",uf:"RS",neighborhood:"",source:"ip"});
  });
  it("mantém escolha explícita em sessão, sem IP aproximado nem coordenadas, com TTL", () => {
    expect(rememberServiceLocality({city:"Curitiba",uf:"PR",neighborhood:"",source:"ip"},sessionStorage,1000)).toBe(false);
    expect(rememberServiceLocality({city:"Florianópolis",uf:"SC",neighborhood:"Centro",source:"manual"},sessionStorage,1000)).toBe(true);
    expect(readServiceLocality(sessionStorage,2000)).toEqual({city:"Florianópolis",uf:"SC",neighborhood:"Centro",source:"manual"});
    expect(readServiceLocality(sessionStorage,1000+6*60*60*1000+1)).toBeNull();
  });
});
