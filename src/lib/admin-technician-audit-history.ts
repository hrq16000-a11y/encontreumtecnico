export type TechnicianAuditTarget = {
  targetType: "technician" | "legacy_review";
  targetKey: string;
  sourceLabel: string;
};

type TechnicianAuditIdentity = {
  demo?: boolean;
  registry?: { technician_id?: string; origin?: string; source_id?: string };
  portalId?: string;
  wpPostId?: number;
};

export type TechnicianAuditEvent = {
  id: string;
  actorId: string;
  action: string;
  reason: string;
  createdAt: string;
  sourceLabel: string;
};

export function technicianAuditTargets(record: TechnicianAuditIdentity): TechnicianAuditTarget[] {
  if (record.demo) return [];
  const targets: TechnicianAuditTarget[] = [];
  const add = (targetType: TechnicianAuditTarget["targetType"], targetKey: string | undefined, sourceLabel: string) => {
    const key = targetKey?.trim();
    if (key && !targets.some((target) => target.targetType === targetType && target.targetKey === key)) {
      targets.push({ targetType, targetKey: key, sourceLabel });
    }
  };

  add("technician", record.registry?.technician_id, "Cadastro administrativo");
  add("technician", record.portalId, "Perfil do portal");

  const wpPostId = record.wpPostId;
  const sourceId = record.registry?.origin === "wordpress" &&
    /^wordpress_20261108:\d+$/.test(record.registry.source_id ?? "")
    ? record.registry.source_id
    : Number.isSafeInteger(wpPostId) && (wpPostId ?? 0) > 0
      ? `wordpress_20261108:${wpPostId}`
      : undefined;
  add("legacy_review", sourceId, "Cadastro histórico WordPress");
  return targets;
}

export function sanitizeTechnicianAuditReason(value: unknown): string {
  if (typeof value !== "string") return "Motivo administrativo registrado.";
  const sanitized = value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[e-mail oculto]")
    .replace(/(?:\+?55\s*)?\(?\d{2}\)?[\s.-]*\d{4,5}[\s.-]*\d{4}/g, "[telefone oculto]")
    .replace(/\\b\\d{10,13}\\b/g, "[telefone oculto]")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link oculto]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  return sanitized || "Motivo administrativo registrado.";
}

const ACTION_LABELS: Record<string, string> = {
  technician_update: "Dados do perfil atualizados",
  technician_comprehensive_edit: "Cadastro 360° atualizado",
  technician_archived: "Perfil arquivado",
  technician_restored_pending: "Perfil restaurado para revisão",
  manual_or_import_technician_created: "Ficha profissional criada",
  manual_or_import_technician_updated: "Ficha profissional atualizada",
  registry_technician_archived: "Registro administrativo arquivado",
  registry_technician_restored: "Registro administrativo restaurado",
  legacy_create_review: "Revisão de cadastro histórico iniciada",
  legacy_update_review: "Cadastro histórico revisado",
};

export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/_/g, " ");
}

export function normalizeTechnicianAuditRows(value: unknown, sourceLabel: string): TechnicianAuditEvent[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const validId = typeof row["id"] === "string" ||
      (typeof row["id"] === "number" && Number.isFinite(row["id"]));
    if (!validId || typeof row["actor_id"] !== "string" ||
        typeof row["action"] !== "string" || !row["action"].trim() ||
        typeof row["created_at"] !== "string" || !Number.isFinite(Date.parse(row["created_at"]))) return [];
    return [{
      id: String(row["id"]),
      actorId: row["actor_id"],
      action: row["action"],
      reason: sanitizeTechnicianAuditReason(row["reason"]),
      createdAt: row["created_at"],
      sourceLabel,
    }];
  });
}
