import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  confirmedLegacyTechnicianBulkAction,
  confirmedTechnicianRegistryImportResult,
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
    expect(directory).toContain("confirmedTechnicianArchiveResult(data, row.registry.technician_id, action)");
    expect(directory).toContain("confirmedAdminTechnicianAction(data, row.portalId, action, previousStatus, row.name)");
    expect(directory).toContain("confirmedLegacyTechnicianBulkAction(data, action)");
    expect(directory).toContain("respostas incertas não serão repetidas");
  });
});
