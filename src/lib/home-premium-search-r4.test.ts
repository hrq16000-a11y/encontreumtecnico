import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const home = readFileSync("src/routes/index.tsx", "utf8");
const rich = readFileSync("src/components/home-rich.tsx", "utf8");

describe("R4 — busca editorial e conteúdo da home", () => {
  it("mantém a recuperação do rascunho, rótulos permanentes e alternativa ao diretório", () => {
    expect(home).toContain('htmlFor="busca-especialidade"');
    expect(home).toContain('<SearchMunicipalityChoice');
    expect(home).not.toMatch(/className="sr-only" htmlFor="busca-/);
    expect(home).toContain('id="busca-especialidade"');
    expect(home).toContain('id="busca-cidade"');
    expect(home).toContain("Recuperando sua busca");
    expect(home).toContain("Abrir diretório de técnicos");
    expect(home).toContain('readUiTextDraft("home")');
    expect(home).toContain('cityEditedByUser.current = true');
    expect(home).toContain('uf: locationUf, bairro: locationNeighborhood, prioridade: locationUf ? "regiao" : ""');
    expect(home).toContain('trackDiscoveryEvent("search_started"');
  });

  it("torna as sugestões acionáveis usando as mesmas categorias do diretório", () => {
    for (const slug of ["cftv", "computadores", "redes", "impressoras"]) {
      expect(home).toContain('value: "' + slug + '"');
      expect(home).toContain('slug: "' + slug + '"');
    }
    expect(home).toContain('role="group" aria-label="Sugestões de especialidades"');
    expect(home).toContain('type="button" aria-pressed={specialty === value}');
    expect(home).toContain('saveUiTextDraft("home", { specialty:value, city, uf:locationUf, neighborhood:locationNeighborhood, source:locationSource })');
  });

  it("expõe guias e diretório nacional como caminhos secundários acessíveis", () => {
    const nav = home.slice(home.indexOf('aria-label="Outros caminhos de descoberta"'), home.indexOf("</nav>", home.indexOf('aria-label="Outros caminhos de descoberta"')));
    expect(nav).toContain('to="/guias"');
    expect(nav).toContain('to="/tecnicos"');
    expect(nav).toContain('prioridade: "nacional"');
    expect(nav).toContain("min-h-11");
  });

  it("não oculta seções importantes antes de scroll nem anima o hero continuamente", () => {
    expect(home).not.toContain("<Reveal>");
    expect(home).not.toContain("animate-float");
    expect(home).not.toContain("animate-rise");
    for (const section of ["home-visual-servicos", "home-modalidades", "home-transparencia", "home-suporte"]) {
      expect(home).toContain('aria-labelledby="' + section + '"');
    }
    expect(home).toContain("<HomePublicProof />");
    expect(home).toContain("<HomeRegionalCounts");
    for (const removed of ["CanaisDeAtendimento", "ValuesSection", "StepsSection", "FindOneSection", "JoinNetworkSection", "CtaBand", "HomeTechnicianJoin", "HomeCommunityInvite", "home-expansao-rede"]) {
      expect(home).not.toContain(removed);
    }
    expect(home.match(/<ProblemAssistant /g)).toHaveLength(1);
    expect(home).toContain('useState("symptom")');
    expect(home).toContain('Tabs.Content value="symptom"');
    expect(home.indexOf("<ProblemAssistant ")).toBeLessThan(home.indexOf('aria-labelledby="home-visual-servicos"'));
    expect(home).toContain("duration-150");
    expect(home).toContain("motion-reduce:transition-none");
    expect(rich).not.toContain("group-hover:opacity-100");
  });
});
