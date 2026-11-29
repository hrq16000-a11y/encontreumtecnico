/** Explicit declarations only; never infer availability from transport or equipment. */
export const SERVICE_MODALITIES = [
  { code: "onsite", label: "Visita presencial" },
  { code: "bench", label: "Atendimento em bancada" },
  { code: "pickup_delivery", label: "Retirada e entrega" },
  { code: "remote", label: "Suporte remoto" },
  { code: "hybrid", label: "Atendimento híbrido" },
] as const;

export type ServiceModality = typeof SERVICE_MODALITIES[number]["code"];

export function isServiceModality(value: unknown): value is ServiceModality {
  return SERVICE_MODALITIES.some(({ code }) => code === value);
}

/** No declaration is not a positive match; never silently expand the filter. */
export function filterDeclaredServiceModalities<T extends { service_modalities?: unknown }>(rows: T[], requested: string): T[] {
  if (!requested) return rows;
  if (!isServiceModality(requested)) return [];
  return rows.filter(row => serviceModalityMatch(row.service_modalities, requested) === "declared");
}

export function declaredServiceModalities(input: unknown): ServiceModality[] {
  if (!Array.isArray(input)) return [];
  return SERVICE_MODALITIES.filter(({ code }) => input.includes(code)).map(({ code }) => code);
}

export function serviceModalityMatch(input: unknown, requested: ServiceModality): "declared" | "not_declared" | "unknown" {
  const declared = declaredServiceModalities(input);
  if (!declared.length) return "unknown";
  return declared.includes(requested) ? "declared" : "not_declared";
}

/** Strict administrative snapshot parser: undefined means unavailable or invalid, not unknown. */
export function readServiceModalityDeclaration(input: unknown): ServiceModality[] | null | undefined {
  if (input === null) return null;
  if (!Array.isArray(input) || input.length > SERVICE_MODALITIES.length ||
      !input.every(isServiceModality) || new Set(input).size !== input.length) return undefined;
  return declaredServiceModalities(input);
}

/** Confirm the exact persisted meaning, distinguishing NULL from explicit clear. */
export function confirmedServiceModalityDeclaration(actual: unknown, expected: ServiceModality[] | null): boolean {
  const parsed = readServiceModalityDeclaration(actual);
  return parsed !== undefined && JSON.stringify(parsed) ===
    JSON.stringify(expected === null ? null : declaredServiceModalities(expected));
}

/** Public labels come only from allowlisted declarations, never from biography text. */
export function publicServiceModalitySummary(input: unknown): string {
  const declared = declaredServiceModalities(input);
  if (!declared.length) return "Modalidades não informadas. Confirme com o profissional.";
  const labels = SERVICE_MODALITIES.filter(({ code }) => declared.includes(code))
    .map(({ code, label }) => code === "bench" ? "Reparo em bancada (logística a combinar)" : label);
  return "Modalidades declaradas: " + labels.join(" · ") + ". Confirme disponibilidade.";
}

/** Conservative initial guidance, separate from any professional's declared offer. */
export function suggestServiceModality(category: string, description: string): string {
  const problem = description.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\b(nao liga|nao da sinal|sem energia|sem imagem|nao carrega|quebrad[oa]|queimad[oa])\b/.test(problem)) {
    return "Avaliação presencial no endereço do cliente ou coleta, reparo em bancada e entrega, quando aplicável.";
  }
  if (["cftv", "eletrica", "climatizacao", "automacao"].includes(category) ||
      /\b(sem internet|sem conexao|internet caiu|internet cai|rede caiu)\b/.test(problem)) {
    return "Avaliação presencial no endereço do cliente.";
  }
  if (/\b(suporte remoto|acesso remoto|configurar|atualizar|software|lento|lentidao)\b/.test(problem) &&
      /\b(com internet|tem internet|internet funciona(?:ndo)?|conectad[oa] (?:a|na) internet|acesso remoto disponivel)\b/.test(problem) &&
      !/\b(nao funciona|nao conecta|nao ha|nao tem|nao esta|nao consigo|sem acesso|sem conexao|sem internet|internet instavel)\b/.test(problem)) {
    return "Suporte remoto pode ser uma opção inicial, mediante avaliação e conexão disponível; visita presencial se necessário.";
  }
  if (["computadores", "impressoras"].includes(category)) {
    return "Avaliação presencial no endereço do cliente ou coleta e entrega, conforme o problema.";
  }
  return "Confirme com o profissional a modalidade adequada ao problema; ainda não há informação suficiente para sugerir atendimento remoto.";
}
