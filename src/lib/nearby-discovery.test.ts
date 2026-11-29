import { describe, expect, it } from "vitest";
import { discoveryChoices, rankDiscoverySuggestions, resolveDiscoveryChoice } from "./nearby-discovery";
const categories = [{ slug: "redes", label: "Redes e Wi-Fi" }, { slug: "computadores", label: "Computadores" }];
const services = [{ slug: "configuracao-wifi", label: "Configuração de Wi-Fi", category_slug: "redes" },
  { slug: "formatacao", label: "Formatação", category_slug: "computadores" },
  { slug: "inativo", label: "Inativo", category_slug: "indisponivel" }];
const options = discoveryChoices(categories, services);
const resolve = (typed: string, selected = "") => resolveDiscoveryChoice(options, typed, selected, categories, services);
describe("Busca perto de mim — seleção única", () => {
  it("resolve serviço ou categoria sem acentos e preserva a categoria canônica", () => {
    expect(resolve("formatacao")).toEqual({ especialidade: "computadores", servico: "formatacao" });
    expect(resolve("Redes e Wi-Fi")).toEqual({ especialidade: "redes", servico: "" });
    expect(resolve("Configuração de Wi-Fi", "service:configuracao-wifi")).toEqual({ especialidade: "redes", servico: "configuracao-wifi" });
  });
  it("não converte texto desconhecido, ambíguo ou serviço inativo em pesquisa genérica", () => {
    expect(resolve("serviço inexistente")).toBeNull();
    expect(resolve("wi-fi")).toBeNull();
    expect(resolve("Inativo")).toBeNull();
    expect(resolve("")).toEqual({ especialidade: "Todas", servico: "" });
  });
});

describe("Sugestões de descoberta em linguagem natural (catálogo ativo)", () => {
  const activeCategories = [
    { slug: "computadores", label: "Computadores e notebooks" },
    { slug: "redes", label: "Redes e conectividade" },
    { slug: "impressoras", label: "Impressoras" },
    { slug: "cftv", label: "Câmeras e segurança eletrônica" },
    { slug: "software", label: "Sistemas e software" },
  ];
  const activeServices = [
    { slug: "montagem-computador", label: "Montagem de computadores", category_slug: "computadores" },
    { slug: "manutencao-notebook", label: "Manutenção de notebooks", category_slug: "computadores" },
    { slug: "manutencao-impressora", label: "Manutenção de impressoras", category_slug: "impressoras" },
    { slug: "instalacao-camera", label: "Instalação de câmeras", category_slug: "cftv" },
    { slug: "recuperacao-dados", label: "Recuperação de dados", category_slug: "software" },
    { slug: "inativo", label: "Manutenção de notebooks", category_slug: "inexistente" },
  ];
  const activeOptions = discoveryChoices(activeCategories, activeServices);
  const rank = (query: string) => rankDiscoverySuggestions(activeOptions, query, activeCategories, activeServices).map(option => option.value);
  it.each([
    ["Meu notebook não liga", "service:manutencao-notebook", "computadores"],
    ["meu laptop está lento", "service:manutencao-notebook", "computadores"],
    ["Minha impressora não imprime", "service:manutencao-impressora", "impressoras"],
    ["Preciso instalar câmeras", "service:instalacao-camera", "cftv"],
    ["Preciso recuperar arquivos", "service:recuperacao-dados", "software"],
  ])("sugere serviço específico e categoria para %s", (query, service, category) => {
    expect(rank(query)).toEqual([service, category]);
  });
  it.each([
    ["Minha internet cai constantemente", "redes"],
    ["Câmera não grava", "cftv"],
    ["Preciso configurar uma rede empresarial", "redes"],
  ])("mantém categoria quando não há serviço específico seguro para %s", (query, category) => {
    expect(rank(query)).toEqual([category]);
  });
  it("mantém alternativas quando há mais de um equipamento e não confirma por inferência", () => {
    expect(rank("Minha impressora e meu roteador não funcionam")).toContain("redes");
    expect(rank("Minha impressora e meu roteador não funcionam")).toContain("impressoras");
    expect(resolveDiscoveryChoice(activeOptions, "Meu notebook não liga", "", activeCategories, activeServices)).toBeNull();
    expect(resolveDiscoveryChoice(activeOptions, "Manutenção de notebooks", "service:manutencao-notebook", activeCategories, activeServices))
      .toEqual({ especialidade: "computadores", servico: "manutencao-notebook" });
  });
  it("não inventa categorias, serviços ou opção genérica para descrições não suportadas", () => {
    for (const query of ["Televisão sem imagem", "Meu celular não carrega", "Meu aparelho não liga"]) {
      expect(rank(query)).toEqual([]);
    }
    const restricted = activeCategories.filter(category => category.slug !== "computadores");
    expect(rankDiscoverySuggestions(discoveryChoices(restricted, activeServices), "Meu notebook não liga", restricted, activeServices)).toEqual([]);
    expect(rank("Meu notebook não liga")).not.toContain("service:inativo");
  });
  it("não escolhe arbitrariamente entre serviços empatados", () => {
    const alternatives = [...activeServices, {slug:"outro-reparo",label:"Reparo de notebooks",category_slug:"computadores"}];
    expect(rankDiscoverySuggestions(discoveryChoices(activeCategories, alternatives), "Meu notebook não liga", activeCategories, alternatives).map(option => option.value))
      .toEqual(["computadores"]);
  });
});
