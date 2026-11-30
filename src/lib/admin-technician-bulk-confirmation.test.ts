import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { publicTextProblem } from "./public-profile-text";
import {
  confirmedLegacyTechnicianBulkAction,
  confirmedTechnicianRegistryImportResult,
  executeTechnicianBulk,
  verifyTechnicianRegistryBulk,
  technicianBulkReference, technicianBulkReasonFits, technicianBulkAuditReason,
} from "./admin-technician-bulk-confirmation";

const id = "11111111-1111-4111-8111-111111111111";

describe("confirmação de operações administrativas em lote", () => {
  it("aceita importação somente quando a criação exata e habilitada foi confirmada", () => {
    expect(confirmedTechnicianRegistryImportResult({
      ok: true, created: true, idempotent: false, technician_id: id,
      updated_at: "2026-11-29T03:00:00.000Z", admin_active: true,
    })).toBe(true);
  });

  it.each([
    null,
    { ok: true },
    { ok: true, created: false, idempotent: true, technician_id: id, updated_at: "2026-11-29T03:00:00Z" },
    { ok: true, created: true, idempotent: false, technician_id: "outro", updated_at: "2026-11-29T03:00:00Z", admin_active: true },
    { ok: true, created: true, idempotent: false, technician_id: id, updated_at: "invalida", admin_active: true },
    { ok: true, created: true, idempotent: false, technician_id: id, updated_at: "2026-11-29T03:00:00Z", admin_active: false },
  ])("rejeita resposta incompleta ou divergente: %o", (value) => {
    expect(confirmedTechnicianRegistryImportResult(value)).toBe(false);
  });

  it("confirma arquivamento histórico por uma única ficha, ação exata e sem publicação", () => {
    expect(confirmedLegacyTechnicianBulkAction({ updated: 1, action: "arquivar", published: false }, "arquivar")).toBe(true);
    expect(confirmedLegacyTechnicianBulkAction({ updated: 2, action: "arquivar", published: false }, "arquivar")).toBe(false);
    expect(confirmedLegacyTechnicianBulkAction({ updated: 1, action: "restaurar", published: false }, "arquivar")).toBe(false);
    expect(confirmedLegacyTechnicianBulkAction({ updated: 1, action: "arquivar", published: true }, "arquivar")).toBe(false);
  });

  it("liga os validadores exatos aos quatro caminhos de escrita do diretório", () => {
    const directory = readFileSync("src/components/admin-technician-unified-directory.tsx", "utf8");
    expect(directory).toContain("confirmedTechnicianRegistryImportResult(data)");
    expect(directory).toContain("confirmedTechnicianArchiveResult(data, row.registry.technician_id, actionName)");
    expect(directory).toContain("confirmedAdminTechnicianAction(data, row.portalId, actionName, previousStatus, row.name)");
    expect(directory).toContain("confirmedLegacyTechnicianBulkAction(data, actionName)");
    expect(directory).toContain("respostas incertas não serão repetidas");
  });
});

describe("recibo individual e releitura independente de lote", () => {
  it("processa cada ID elegível uma só vez e não transforma erros parciais em sucesso", async () => {
    const calls: string[] = [];
    const progress: string[][] = [];
    const targets = ["ok", "write-error", "read-error", "wrong-state", "skip", "last"]
      .map((key) => ({ key, name: "Nome homônimo", eligible: key !== "skip" }));
    const result = await executeTechnicianBulk(targets, async ({ key }) => {
      calls.push("write:" + key);
      if (key === "write-error") throw new Error("secret write response");
      return async () => {
        calls.push("read:" + key);
        if (key === "read-error") throw new Error("secret read response");
        return key !== "wrong-state";
      };
    }, (items) => progress.push(items.map(({ state }) => state)));
    expect(calls).toEqual([
      "write:ok", "read:ok", "write:write-error", "write:read-error", "read:read-error",
      "write:wrong-state", "read:wrong-state", "write:last", "read:last",
    ]);
    expect(result.map(({ key, state }) => [key, state])).toEqual([
      ["ok", "confirmed"], ["write-error", "write_unconfirmed"], ["read-error", "read_unconfirmed"],
      ["wrong-state", "read_unconfirmed"], ["skip", "not_applicable"], ["last", "confirmed"],
    ]);
    expect(progress[0]).toEqual(["pending", "pending", "pending", "pending", "not_applicable", "pending"]);
    expect(progress.at(-1)).toEqual(result.map(({ state }) => state));
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  const revision = "2026-11-29T03:00:00.000Z";
  const expected = { id, sourceId: "wordpress_20261108:42", origin: "wordpress", archived: true, active: false, revision };
  const verified = { technician_id: id, source_id: expected.sourceId, origin: expected.origin,
    archived: true, admin_active: false, updated_at: revision };
  it("procura por ID em páginas posteriores, sem aceitar homônimos", async () => {
    const offsets: number[] = [];
    const result = await verifyTechnicianRegistryBulk(async (offset) => {
      offsets.push(offset);
      return offset === 0 ? Array.from({ length: 100 }, () => ({ ...verified, technician_id: "wrong" })) : [verified];
    }, expected);
    expect(result).toBe(true);
    expect(offsets).toEqual([0, 100]);
  });
  it.each([
    { ...verified, technician_id: "wrong" },
    { ...verified, source_id: "wordpress_20261108:43" },
    { ...verified, origin: "manual" },
    { ...verified, archived: false },
    { ...verified, admin_active: true },
    { ...verified, updated_at: "2026-11-29T03:00:01.000Z" },
  ])("não confirma releitura divergente: %o", async (row) => {
    expect(await verifyTechnicianRegistryBulk(async () => [row], expected)).toBe(false);
  });
  it("não interpreta resposta vazia ou inválida como persistência", async () => {
    expect(await verifyTechnicianRegistryBulk(async () => [], expected)).toBe(false);
    expect(await verifyTechnicianRegistryBulk(async () => ({ ok: true }), expected)).toBe(false);
  });
  it("mantém o recibo fora dos filtros e usa releitura nos quatro caminhos", () => {
    const directory = readFileSync("src/components/admin-technician-unified-directory.tsx", "utf8");
    expect(directory).toContain("executeTechnicianBulk(targets");
    expect(directory).toContain('readRegistry(row.name,');
    expect(directory).toContain('readRegistry(record.display_name,');
    expect(directory).toContain('.select("id,status").eq("id", id).maybeSingle()');
    expect(directory).toContain('.eq("source_key", "wordpress_20261108").eq("wp_post_id", id).maybeSingle()');
    expect(directory).toContain("Referência de correlação do lote:");
    expect(directory).toContain("technicianBulkAuditReason(baseJustification, reference)");
    expect(directory.match(/(?:_reason|p_reason): justification/g)).toHaveLength(5);
    expect(directory).toContain("bulkLock.current");
    expect(directory).toContain("cleanUnifiedSearch(draft) === term");
  });
});

describe("referência persistida no motivo individual", () => {
  const reference = technicianBulkReference("12345678-1234-4234-9234-123456789abc");
  it("codifica o UUID completo sem dígitos nem contato, com referências distintas", () => {
    expect(reference).toMatch(/^[cdefghijklmnpqrx]{32}$/);
    expect(technicianBulkReference("12345678-1234-4234-9234-123456789abd")).not.toBe(reference);
    expect(technicianBulkReference("12345678-1234-4234-9234-123456789ABC")).toBe(reference);
    expect(() => technicianBulkReference("inválido")).toThrow();
    expect(publicTextProblem(technicianBulkAuditReason("Revisão de cadastro 1234567", reference), "identity")).toBeNull();
  });
  it("preserva motivo e categoria com o mesmo marcador exato", () => {
    expect(technicianBulkAuditReason("  Revisar ficha — acrescentar categoria redes  ", reference))
      .toBe("Revisar ficha — acrescentar categoria redes [lote: " + reference + "]");
  });
  it("reserva espaço para a referência sem truncar motivos", () => {
    const max = 400 - (" [lote: " + reference + "]").length;
    expect(technicianBulkReasonFits("x".repeat(max))).toBe(true);
    expect(technicianBulkAuditReason("x".repeat(max), reference)).toHaveLength(400);
    expect(technicianBulkReasonFits("x".repeat(max + 1))).toBe(false);
    expect(() => technicianBulkAuditReason("x".repeat(max + 1), reference)).toThrow();
    expect(() => technicianBulkAuditReason("Motivo válido", "ref inválida")).toThrow();
  });
});
