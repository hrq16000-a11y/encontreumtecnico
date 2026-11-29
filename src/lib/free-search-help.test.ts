import { describe, expect, it } from "vitest";
import { contextualFreeHelp } from "./free-search-help";
import { matchingAssistanceDraft, type AssistanceDraft } from "./assistance-draft";

describe("Contexto do funil a partir da busca", () => {
  it("captura apenas filtros esperados, sem descrição sensível, query integral ou UTM", () => {
    const ctx = contextualFreeHelp({}, "/tecnicos", "?cidade=Curitiba&uf=PR&bairro=Centro&especialidade=computadores&servico=formatacao-de-notebooks&modalidade=remote&problema=secreto&utm_source=segredo");
    expect(ctx).toEqual({sourcePath:"/tecnicos", placement:"contextual-cta", attribution:{sourcePath:"/tecnicos",placement:"contextual-cta"}, city:"Curitiba", uf:"PR", neighborhood:"Centro", categorySlug:"computadores", serviceSlug:"formatacao-de-notebooks", serviceModality:"remote"});
  });
  it("mantém a prioridade do CTA e rejeita parâmetros incompatíveis", () => {
    expect(contextualFreeHelp({city:"Florianópolis",uf:"SC",service:"Redes"}, "/tecnicos", "?cidade=Curitiba&uf=PR&bairro=Centro&especialidade=computadores&modalidade=invalid"))
      .toEqual({city:"Florianópolis",uf:"SC",service:"Redes",sourcePath:"/tecnicos",placement:"contextual-cta",attribution:{sourcePath:"/tecnicos",placement:"contextual-cta"}});
    const invalid = contextualFreeHelp({}, "/tecnicos", "?cidade=Curitiba&uf=ZZ&especialidade=Todas&servico=%3Ctag%3E");
    expect(invalid.city).toBeUndefined();
    expect(invalid.serviceSlug).toBeUndefined();
    expect(invalid.categorySlug).toBeUndefined();
    expect(contextualFreeHelp({}, "/lp3", "?uf=PR&cidade=Curitiba").city).toBeUndefined();
  });
  it("não reaproveita descrição de uma busca de serviço diferente", () => {
    const draft: AssistanceDraft = {origin:{categorySlug:"computadores",serviceModality:"remote"},mode:"managed",step:1,name:"",email:"",service:"Computadores",when:"Amanhã",problem:"Descrição anterior",city:"",uf:"",neighborhood:""};
    expect(matchingAssistanceDraft(draft, {categorySlug:"redes",serviceModality:"remote"})).toBeNull();
    expect(matchingAssistanceDraft(draft, {categorySlug:"computadores",serviceModality:"onsite"})).toBeNull();
    expect(matchingAssistanceDraft(draft, {categorySlug:"computadores",serviceModality:"remote"})).toBe(draft);
  });
});
