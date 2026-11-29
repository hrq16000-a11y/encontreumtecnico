import { describe, expect, it } from "vitest";
import { parsePostalCandidate, postalCodeFromQuery, validatePostalCandidate } from "./postal-locality";
const catalog = [{id:4106902,name:"Curitiba",uf:"PR"},{id:4205407,name:"Florianópolis",uf:"SC"}];
const response = {cep:"80000-000",localidade:"Curitiba",uf:"PR",ibge:"4106902",bairro:"Batel",logradouro:"Rua de teste",complemento:"Número 10"};
describe("CEP opcional no campo único", () => {
  it("aceita apenas CEP completo, não telefone, texto ou cidade", () => {
    expect(postalCodeFromQuery("80000-000")).toBe("80000000");
    expect(postalCodeFromQuery("80000000")).toBe("80000000");
    for(const input of ["80000", "Curitiba", "41999991234","CEP 80000-000","800000000"]) expect(postalCodeFromQuery(input)).toBeNull();
  });
  it("cruza código, nome e UF com IBGE e descarta CEP, rua e número", () => {
    const candidate = parsePostalCandidate(response, "80000000");
    expect(candidate).toEqual({city:"Curitiba",uf:"PR",municipalityId:4106902,neighborhood:"Batel"});
    expect(validatePostalCandidate(candidate!,catalog)).toEqual(candidate);
    expect(validatePostalCandidate({...candidate!,uf:"SC"},catalog)).toBeNull();
    expect(validatePostalCandidate({...candidate!,city:"Florianópolis"},catalog)).toBeNull();
    expect(validatePostalCandidate({...candidate!,municipalityId:4205407},catalog)).toBeNull();
    expect(parsePostalCandidate(response,"80000001")).toBeNull();
  });
  it("não inventa bairro para CEP genérico, região ampla ou cidade repetida", () => {
    for(const bairro of ["", "Curitiba/PR", "Grande Curitiba", "https://exemplo.com"]) expect(parsePostalCandidate({...response,bairro},"80000000")?.neighborhood).toBe("");
    expect(parsePostalCandidate({...response,erro:true},"80000000")).toBeNull();
  });
});
