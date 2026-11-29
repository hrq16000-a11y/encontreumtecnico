import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const page = readFileSync("src/routes/tecnicos.index.tsx", "utf8");
const card = readFileSync("src/components/technician-search-card.tsx", "utf8");

describe("Busca compacta: filtros e perfis com privacidade", () => {
  it("mostra especialidade e localidade única antes das opções avançadas", () => {
    const start = page.indexOf('aria-label="Filtros da busca"');
    const advanced = page.indexOf('id="filtros-avancados"');
    const specialty = page.indexOf('id="filtro-especialidade"', start);
    expect(page).not.toContain('id="filtro-uf"');
    const city = page.indexOf('id="filtro-cidade"', start);
    expect(start).toBeGreaterThan(0);
    expect(specialty).toBeGreaterThan(start);
    expect(city).toBeGreaterThan(specialty);
    expect(advanced).toBeGreaterThan(city);
    for (const id of ['filtro-servico', 'filtro-bairro', 'filtro-regiao']) {
      expect(page.indexOf('id="' + id + '"')).toBeGreaterThan(advanced);
    }
    expect(page).toContain('aria-expanded={showAdvanced}');
    expect(page).toContain('aria-controls="filtros-avancados"');
    expect(page).toContain('aria-controls="localidade-busca-diretorio"');
    expect(page).toContain('id="localidade-busca-diretorio" hidden={!locationOpen}');
    expect(page).toContain('<details aria-label="Sugestões nacionais de outras localidades"');
    expect(page).toContain('onClick={() => setShowAdvanced(value => !value)}');
    expect(page).toContain('className={showAdvanced ? "mt-3 grid');
    expect(page).toContain('motion-reduce:transition-none');
  });

  it("mantém filtros montados e reinicia apenas rascunhos dependentes quando a cidade muda", () => {
    expect(page).toContain('rememberServiceLocality({city:cidade,uf,neighborhood:bairro,source:"manual"})');
    expect(page).toContain('key={`filtro-cidade-${search.uf}-${filterResetRevision}`}');
    expect(page).toContain('key={`filtro-bairro-${search.uf}-${search.cidade}-${filterResetRevision}`}');
    expect(page).toContain('key={`filtro-regiao-${search.uf}-${search.cidade}-${filterResetRevision}`}');
    expect(page).toContain('trackFilter("especialidade", selection.especialidade)');
    expect(page).toContain('trackFilter("cidade", cidade)');
    expect(page).toContain('prioridade: event.target.checked ? "regiao" : ""');
    expect(page).toContain('localMatchLabel(t,');
    expect(page).toContain('listApprovedTechnicians({ data: deps })');
    expect(page).toContain('Limpar filtros');
    expect(page).toContain('onClick={clearAllFilters}');
    const clearStart = page.indexOf('const clearAllFilters =');
    const clearAction = page.slice(clearStart, page.indexOf('return (', clearStart));
    expect(clearAction).toContain('clearDirectoryPendingFilters();');
    expect(clearAction).toContain('update({ especialidade: "Todas", servico: "", bairro: "", regiao: "", modalidade: "" });');
    expect(clearAction).toContain('setFilterResetRevision(value => value + 1)');
    expect(page).toContain('setShowAdvanced(true)');
  });

  it("coloca resultados antes das orientações e evita avisos duplicados", () => {
    const cards = page.indexOf('<TechnicianSearchCard');
    const tally = page.indexOf('aria-live="polite"');
    const context = page.indexOf('aria-label="Orientações da especialidade selecionada"');
    expect(tally).toBeGreaterThan(0);
    expect(cards).toBeGreaterThan(tally);
    expect(context).toBeGreaterThan(cards);
    expect(page).not.toContain('aria-label="Transparência e confiança na busca"');
    expect(page).toContain("Contatos particulares continuam protegidos");
    expect(page).not.toContain("CustomerLocationButton");
    expect(page).toContain('<SponsoredPublicSlot slotKey="search.top"');
    expect(page).toContain('<LegacyPublicArchive show={canShowLegacyArchive(search)} />');
    expect(page).toContain("Em todo o Brasil");
    expect(page).toContain("Perfis públicos declarados");
  });

  it("recupera paginação vazia sem confundir com ausência de técnicos ou abrir convite automático", () => {
    expect(page).toContain("search.pagina > 1 ? (");
    expect(page).toContain("Esta página da busca não tem resultados");
    expect(page).toContain('onClick={() => void update({ pagina: 1 })}');
    expect(page).toContain("Voltar à primeira página");
    expect(page).not.toContain('openDirectoryHelp("directory-empty")');
    expect(page).not.toContain("eut-free-help-invite");
    expect(page).toContain("onClick={() => openDirectoryHelp()}");
    expect(page).toContain("Pedir ajuda grátis");
    expect(page).toContain("restoreResultsFocus.current = true; void update({ modalidade:");
    expect(page).toContain("resultsHeadingRef.current?.focus()");
    expect(page).toContain('title="Nenhum técnico encontrado com estes filtros"');
  });

  it("amplia a área sem remover especialidade ou serviço, somente por ação explícita", () => {
    expect(page).toContain('onClick={broadenToState}');
    const start = page.indexOf("const broadenToState =");
    const action = page.slice(start, page.indexOf("const clearAllFilters", start));
    expect(action).toContain("clearDirectoryPendingFilters()");
    expect(action).toContain('update({ cidade: "", bairro: "", regiao: "", prioridade: "" })');
    expect(action).not.toMatch(/especialidade:|servico:|uf:/);
  });

  it("preserva foto real e apenas sinais factuais, sem telefone ou avaliações inventadas", () => {
    expect(card).toContain('avatarPath={t.avatar_path}');
    expect(card).toContain('params={{ tecnicoId: t.public_slug }}');
    expect(card).toContain('aria-label={"Ver perfil e serviços de " + t.display_name}');
    expect(card).toContain('t.online_now');
    expect(card).toContain('Atividade recente, sem garantia de disponibilidade');
    expect(card).toContain('t.referral_highlight');
    expect(card).toContain('Destaque por indicações');
    expect(card).toContain('t.service_slugs.slice(0, 3)');
    expect(card).toContain('formatPublicLocation(t)');
    expect(card).not.toContain('t.pioneer_bronze');
    expect(card).toContain("Ver perfil completo");
    expect(card).toContain('motion-reduce:transition-none');
    expect(card).not.toMatch(/href=["'](?:tel:|mailto:|https?:\/\/wa\.me)/i);
    expect(card).not.toContain('t.phone_number');
  });
});
