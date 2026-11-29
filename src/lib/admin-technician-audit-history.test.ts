import { describe, expect, it } from "vitest";
import {
  auditActionLabel,
  normalizeTechnicianAuditRows,
  sanitizeTechnicianAuditReason,
  technicianAuditTargets,
} from "./admin-technician-audit-history";

describe("identidades e eventos do histórico administrativo 360°", () => {
  it("consulta somente identidades exatas vinculadas, sem procurar por nome", () => {
    expect(technicianAuditTargets({
      registry: { technician_id: "registry-1", origin: "wordpress", source_id: "wordpress_20261108:42" },
      portalId: "portal-1",
      wpPostId: 42,
    })).toEqual([
      { targetType: "technician", targetKey: "registry-1", sourceLabel: "Cadastro administrativo" },
      { targetType: "technician", targetKey: "portal-1", sourceLabel: "Perfil do portal" },
      { targetType: "legacy_review", targetKey: "wordpress_20261108:42", sourceLabel: "Cadastro histórico WordPress" },
    ]);
  });

  it("não consulta registros de demonstração nem origens sem identidade", () => {
    expect(technicianAuditTargets({ demo: true, registry: { technician_id: "demo-1" } })).toEqual([]);
    expect(technicianAuditTargets({})).toEqual([]);
  });

  it("oculta telefone, e-mail e links de justificativas antigas", () => {
    const value = sanitizeTechnicianAuditReason("Revisão 41999998888, teste@example.com e https://exemplo.com");
    expect(value).toContain("[telefone oculto]");
    expect(value).toContain("[e-mail oculto]");
    expect(value).toContain("[link oculto]");
    expect(value).not.toContain("41999998888");
    expect(value).not.toContain("teste@example.com");
    expect(value).not.toContain("https://exemplo.com");
  });

  it("normaliza apenas eventos com identidade, ação e data válidas", () => {
    const rows = normalizeTechnicianAuditRows([
      { id: 1, actor_id: "admin-123456", action: "technician_update", reason: "Ajuste", created_at: "2026-11-29T03:00:00Z", before_state: { phone: "41999998888" } },
      { id: 2, actor_id: "admin-2", action: "invalid", reason: "x", created_at: "data inválida" },
      { id: 3, action: "sem responsável", created_at: "2026-11-29T03:00:00Z" },
    ], "Perfil do portal");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "1", actorId: "admin-123456", action: "technician_update",
      reason: "Ajuste", sourceLabel: "Perfil do portal",
    });
    expect(auditActionLabel(rows[0]?.action ?? "")).toBe("Dados do perfil atualizados");
  });

  it("limita justificativa longa e usa rótulo seguro para ação desconhecida", () => {
    expect(sanitizeTechnicianAuditReason("x".repeat(250))).toHaveLength(180);
    expect(auditActionLabel("acao_desconhecida")).toBe("acao desconhecida");
  });
});
