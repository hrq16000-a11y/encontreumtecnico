import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cleanUnifiedSearch } from "../components/admin-technician-unified-directory";
import { portalTechnicianSearchOr } from "./admin-technician-locality-search";

describe("busca administrativa unificada", () => {
  it("normaliza termos sem introduzir operadores PostgREST", () => {
    expect(cleanUnifiedSearch("  Curitiba, (41)   ")).toBe("Curitiba 41");
    expect(cleanUnifiedSearch("São José dos Pinhais")).toBe("São José dos Pinhais");
    expect(cleanUnifiedSearch("Teste interno de homologacao EUT — QA 284")).toBe("Teste interno de homologacao EUT — QA 284");
  });
  it("inclui localidade operacional na busca principal e global, sem remover atualização após gravações", () => {
    expect(portalTechnicianSearchOr("Curitiba")).toBe(
      "display_name.ilike.%Curitiba%,city.ilike.%Curitiba%,state_uf.ilike.%Curitiba%,region.ilike.%Curitiba%"
    );
    expect(portalTechnicianSearchOr("PR")).toContain("state_uf.ilike.%PR%");
    expect(portalTechnicianSearchOr("Curitiba, (41)")).toContain("city.ilike.%Curitiba 41%");
    expect(portalTechnicianSearchOr("  ")).toBe("");
    const directory = readFileSync("src/components/admin-technician-unified-directory.tsx", "utf8");
    const global = readFileSync("src/components/admin-global-search.tsx", "utf8");
    expect(directory).toContain("if (term) query = query.or(portalTechnicianSearchOr(term));");
    expect(global).toContain(".or(portalTechnicianSearchOr(term))");
    expect(directory).toContain("onUpdated={refreshAfterSaved}");
  });
  it("exibe técnicos das três origens numa única consulta protegida", () => {
    const page = readFileSync("src/routes/admin.tsx", "utf8");
    const directory = readFileSync("src/components/admin-technician-unified-directory.tsx", "utf8");
    expect(page).toContain("<AdminTechnicianUnifiedDirectory adminOwnerId={user.id} />");
    expect(page).not.toContain('<AdminMemberInvites initialRole="tecnico" />');
    expect(page).not.toContain("Gerenciar dados e situação dos técnicos do portal");
    expect(page).not.toContain("Gerenciar fichas importadas do WordPress");
    expect(page).toContain("<LegacyReviewQueue onlyTechnicians />");
    expect(directory).toContain('db.from("legacy_review_profiles")');
    expect(directory).toContain('db.from("technicians")');
    expect(directory).toContain('readGuiafixStaging(Object.values(captures))');
    expect(directory).toContain('.eq("kind", "candidate")');
    expect(directory).toContain('.ilike("corrected_name", `%${term}%`)');
    expect(directory).not.toContain('Carregar mais técnicos WordPress');
    expect(directory).not.toContain('Carregar mais técnicos do portal');
    expect(directory).not.toContain("Carregar mais técnicos");
    expect(directory).toContain("unifiedPageSlice(");
    expect(directory).toContain("Paginação do diretório unificado");
    expect(directory).toContain("Últimos cadastros");
    expect(directory).toContain("A importação não indica quando a pessoa se cadastrou originalmente.");
    expect(directory).toContain('importedAt: item.imported_at');
    expect(directory).not.toContain('if (recentOnly) return { rows: [] as DirectoryRow[], total: 0 }');
    expect(directory).toContain("Cidade, região ou UF");
    expect(directory).toContain("Categoria ou especialidade");
    expect(directory).toContain("Categoria cadastrada");
    expect(directory).toContain("Serviço cadastrado");
    expect(directory).toContain("Limpar todos os filtros");
    expect(directory).toContain("Não foi possível consultar as categorias ativas do catálogo.");
    expect(directory).toContain("filterRegion(row.regionKey");
    expect(directory).toContain("filterSpecialty(categoryKeyword(");
    expect(directory).toContain("selectedTechnicianId={row.portalId}");
    expect(directory).toContain('db.rpc("eut_admin_legacy_action"');
    expect(directory).toContain('data?.updated !== 1 || data?.published !== false');
    expect(directory).toContain('row.origin === "guiafix"');
    expect(directory).toContain('aria-label="Forma de exibição"');
    expect(directory).toContain('aria-label="Ações em massa"');
    expect(directory).toContain("Copiar nomes (");
    expect(directory).toContain('selectedRows.map((row) => row.name).join("\\n")');
    expect(directory).toContain("Ver ficha");
    expect(directory).toContain("Selecionar página");
    expect(directory).toContain('value="name-desc"');
    expect(directory).toContain('value="updated"');
    expect(directory).not.toMatch(/private_contacts|auth\.admin|service_role|\.from\("eut_technician_private_contacts"\)/);
  });
  it("filtra completude antes da paginação, consulta a coleção inteira e não exibe total parcial", () => {
    const directory = readFileSync("src/components/admin-technician-unified-directory.tsx", "utf8");
    expect(directory).toContain('!serviceFilter && catalogFilter === "all"');
    expect(directory).toContain('serviceFilter || catalogFilter !== "all"');
    expect(directory.indexOf("matchesTechnicianCatalogFilter(row, catalogFilter)")).toBeLessThan(directory.indexOf("unifiedPageSlice(merged.rows, page)"));
    expect(directory).toContain('catalogFilter !== "all" && (!registryAvailable || !allLoaded || failed)');
    expect(directory).toContain('!catalogQueryIncomplete && results.length === 0');
    expect(directory).toContain('setCatalogFilter("all")');
    expect(directory).toContain('Completude do catálogo');
  });
  it("permite gerir clientes antigos na própria área de clientes", () => {
    const page = readFileSync("src/routes/admin.tsx", "utf8");
    const queue = readFileSync("src/components/legacy-review-queue.tsx", "utf8");
    expect(page).toContain("<LegacyReviewQueue onlyClients />");
    expect(queue).toContain('useState<LegacyKind>(exactRecord?.kind ?? (onlyClients ? "employer" : "candidate"))');
    expect(queue).toContain('Ordenar entradas históricas');
  });
});
