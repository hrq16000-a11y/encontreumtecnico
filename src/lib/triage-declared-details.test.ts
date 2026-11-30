import { describe, expect, it } from "vitest";
import { extractDeclaredTriageDetails, declaredTriageRows } from "./triage-declared-details";

describe("detalhes explicitamente relatados — Home oficial", () => {
  it("extrai marca/modelo associados ao equipamento, código e contexto declarado sem inferir diagnóstico", () => {
    expect(extractDeclaredTriageDetails("Minha impressora Epson L3250 não imprime; erro: E-01; contexto: empresa."))
      .toEqual({brand:"Epson",model:"L3250",error:"E-01",context:"Empresarial"});
    expect(extractDeclaredTriageDetails("Meu notebook não inicia; marca: Dell; modelo: Inspiron 15; mensagem de erro: Sem sinal; uso: residencial."))
      .toEqual({brand:"Dell",model:"Inspiron 15",error:"Sem sinal",context:"Residencial"});
    expect(extractDeclaredTriageDetails("Meu celular travou.")).toEqual({});
    expect(declaredTriageRows("Meu notebook não inicia; marca: Dell")).toEqual([{label:"Marca relatada",value:"Dell"}]);
  });
  it("omite candidatos conflitantes, não informados ou sensíveis", () => {
    expect(extractDeclaredTriageDetails("marca: Dell; marca: Lenovo; modelo: não sei; erro: talvez E01; contexto: loja; contexto: empresa.")).toEqual({});
    expect(extractDeclaredTriageDetails("Meu notebook Dell XPS13 e minha impressora Epson L3250 falharam.")).toEqual({});
    expect(extractDeclaredTriageDetails("marca: ana@example.test; modelo: token: segredo123; erro: 4111 1111 1111 1111; contexto: não informado.")).toEqual({});
    expect(extractDeclaredTriageDetails("Não é para minha empresa.")).toEqual({});
    expect(extractDeclaredTriageDetails("contexto: constructor; modelo: não tenho certeza.")).toEqual({});
    expect(extractDeclaredTriageDetails("Meu notebook Dell ou Lenovo parou.")).toEqual({});
    expect(extractDeclaredTriageDetails("Meu notebook Dell parou. " + "a".repeat(1000))).toEqual({});
  });
});
