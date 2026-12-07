import { describe, expect, it } from "vitest";
import { prepareTechnicianCsv, confirmTechnicianCsvImport } from "./admin-technician-csv-import";

const categories = [{ slug: "informatica", label: "Informática" }];

describe("importação real de técnicos sem dados inventados", () => {
  it("aceita CSV delimitado por ponto e vírgula, preserva nomes e gera idempotência", () => {
    const csv = 'nome;cidade;ddd;categoria;telefone\n"Empresa; Tecnologia";Curitiba;41;Informática;(41) 99999-9999\n';
    const rows = prepareTechnicianCsv(csv, categories);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      displayName: "Empresa; Tecnologia", regionApprox: "Curitiba", ddd: "41",
      categorySlugs: ["informatica"], phoneE164: "+5541999999999",
    });
    expect(prepareTechnicianCsv(csv, categories)[0]?.sourceId).toBe(rows[0]?.sourceId);
  });
  it("bloqueia dados inválidos antes de qualquer gravação", () => {
    expect(() => prepareTechnicianCsv("nome,telefone\nA,(41) 99999-9999", categories)).toThrow(/nome/);
    expect(() => prepareTechnicianCsv("nome;categoria\nEmpresa;categoria inventada", categories)).toThrow(/categoria/);
    expect(() => prepareTechnicianCsv("nome;cidade\nEmpresa;Curitiba\nNome", categories)).toThrow(/colunas/);
  });
  it("bloqueia contatos repetidos no mesmo arquivo sem expor os números", () => {
    const csv = "nome;telefone\nTécnico Um;(41) 99999-9999\nTécnico Dois;+55 41 99999-9999";
    expect(() => prepareTechnicianCsv(csv, categories)).toThrow("Linha 3: contato repetido na linha 2");
  });
  it("aceita cidade/UF e lotes grandes sem inventar município IBGE", () => {
    const header = "nome;cidade;telefone";
    const body = Array.from({ length: 5_000 }, (_, index) =>
      `Técnico ${index + 1};Santo André/SP;(11) 99999-${String(index).padStart(4, "0")}`);
    const rows = prepareTechnicianCsv([header, ...body].join("\n"), categories);
    expect(rows).toHaveLength(5_000);
    expect(rows[0]).toMatchObject({ declaredCity: "Santo André", declaredUf: "SP", cityIbgeId: null, lineNumber: 2 });
    expect(rows[4_999]?.lineNumber).toBe(5_001);
    expect(() => prepareTechnicianCsv([header, ...body, "Técnico Extra;Santo André/SP;(11) 99999-5000"].join("\n"), categories))
      .toThrow(/5\.000/);
  });
});

describe("confirmação individual da importação CSV", () => {
  const row = prepareTechnicianCsv("nome;cidade\nTécnico Sintético;Curitiba", categories)[0]!;
  const id = "11111111-2222-4333-8444-555555555555";
  const revision = "2026-11-17T13:00:00Z";
  const receipt = { ok: true, created: true, idempotent: false, technician_id: id, updated_at: revision, admin_active: true };
  const checked = { technician_id: id, origin: "other_import", source_id: row.sourceId, updated_at: revision, admin_active: true, archived: false, is_demo: false };

  it("só confirma uma nova ficha após releitura por UUID, origem, revisão e habilitação", async () => {
    let calls = 0;
    expect(await confirmTechnicianCsvImport(row, receipt, async () => { calls += 1; return [checked]; })).toBe("created");
    expect(calls).toBe(1);
    expect(await confirmTechnicianCsvImport(row, receipt, async () => [{ ...checked, admin_active: false }])).toBe("read_unconfirmed");
    expect(await confirmTechnicianCsvImport(row, receipt, async () => [{ ...checked, archived: true }])).toBe("read_unconfirmed");
    expect(await confirmTechnicianCsvImport(row, receipt, async () => [{ ...checked, is_demo: true }])).toBe("read_unconfirmed");
  });

  it("preserva fichas preexistentes suspensas ou arquivadas sem alegar habilitação", async () => {
    const preservedReceipt = { ok: true, created: false, idempotent: true, technician_id: id, updated_at: revision };
    expect(await confirmTechnicianCsvImport(row, preservedReceipt, async () => [{ ...checked, admin_active: false, archived: true }])).toBe("preserved");
  });

  it("rejeita recibo incompleto ou divergente sem consultar o diretório", async () => {
    const read = async () => { throw new Error("read must not occur"); };
    expect(await confirmTechnicianCsvImport(row, { ok: true, technician_id: id }, read)).toBe("write_unconfirmed");
    expect(await confirmTechnicianCsvImport(row, { ...receipt, idempotent: true }, read)).toBe("write_unconfirmed");
    expect(await confirmTechnicianCsvImport(row, { ...receipt, updated_at: "invalid" }, read)).toBe("write_unconfirmed");
  });

  it("não confirma homônimo, outra origem, fonte ou revisão e não vaza erros", async () => {
    for (const other of [
      { ...checked, technician_id: "11111111-2222-4333-8444-555555555556" },
      { ...checked, origin: "wordpress" },
      { ...checked, source_id: "other_import:other:1" },
      { ...checked, updated_at: "2026-11-17T13:00:01Z" },
    ]) {
      expect(await confirmTechnicianCsvImport(row, receipt, async () => [other])).toBe("read_unconfirmed");
    }
    expect(await confirmTechnicianCsvImport(row, receipt, async () => { throw Error("private payload"); })).toBe("read_unconfirmed");
  });

  it("procura na próxima página e nunca aceita uma página estruturalmente inválida", async () => {
    const offsets: number[] = [];
    expect(await confirmTechnicianCsvImport(row, receipt, async (offset) => {
      offsets.push(offset);
      return offset === 0 ? Array.from({ length: 100 }, () => ({ technician_id: "other" })) : [checked];
    })).toBe("created");
    expect(offsets).toEqual([0, 100]);
    expect(await confirmTechnicianCsvImport(row, receipt, async () => null)).toBe("read_unconfirmed");
  });
});
