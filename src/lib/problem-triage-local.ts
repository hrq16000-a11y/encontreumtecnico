export const CATALOG_CATEGORIES = [
  "computadores", "software", "redes", "impressoras", "cftv",
  "automacao", "eletrica", "climatizacao", "comunicacoes", "design-grafico",
] as const;

export type TriageDossier = {
  summary: string;
  equipment: string;
  symptoms: string[];
  urgency: "urgent" | "tomorrow" | "flexible" | "unknown";
  nextStep: string;
};

export type LocalTriage = {
  ok: true;
  category: string;
  reason: string;
  city: string;
  region: string;
  keywords: string[];
  dossier: TriageDossier;
};

const normalized = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const EQUIPMENT_SIGNALS: Array<{ label: string; signals: string[] }> = [
  { label: "Celular / smartphone", signals: ["celular", "smartphone", "iphone", "android"] },
  { label: "Notebook", signals: ["notebook", "laptop"] },
  { label: "Computador", signals: ["computador", "desktop", "pc"] },
  { label: "Impressora", signals: ["impressora", "multifuncional", "scanner"] },
  { label: "Roteador / rede Wi-Fi", signals: ["roteador", "wifi", "wi-fi", "modem"] },
  { label: "CFTV / câmera de segurança", signals: ["camera de seguranca", "cftv", "dvr", "nvr"] },
  { label: "Câmera", signals: ["camera"] },
  { label: "Ar-condicionado", signals: ["ar condicionado", "split", "evaporadora", "condensadora"] },
];

const SYMPTOM_SIGNALS: Array<{ label: string; signals: string[] }> = [
  { label: "Travamentos ou congelamentos", signals: ["travou", "travando", "congelou", "congelando", "nao responde"] },
  { label: "Não liga ou não inicia", signals: ["nao liga", "nao inicia", "nao acende"] },
  { label: "Falha de conexão", signals: ["nao conecta", "sem internet", "wifi cai", "wi-fi cai"] },
  { label: "Falha de impressão", signals: ["nao imprime", "papel atolado", "puxa papel"] },
  { label: "Lentidão", signals: ["lento", "lentidao", "demora"] },
  { label: "Ruído ou aquecimento", signals: ["barulho", "ruido", "esquentando", "superaquece"] },
];

function hasSignal(text: string, signal: string): boolean {
  return text.includes(normalized(signal));
}

export function buildLocalTriageDossier(description: string): TriageDossier {
  const text = normalized(description);
  const equipment = EQUIPMENT_SIGNALS.find(group => group.signals.some(signal => hasSignal(text, signal)))?.label ?? "";
  const symptoms = SYMPTOM_SIGNALS
    .filter(group => group.signals.some(signal => hasSignal(text, signal)))
    .map(group => group.label)
    .slice(0, 4);
  const urgency: TriageDossier["urgency"] =
    /\b(sem pressa|quando puder|sem urgencia|nao e urgente|nao tenho urgencia)\b/.test(text) ? "flexible" :
    /\b(urgente|urgencia|hoje|agora|imediato|imediata)\b/.test(text) ? "urgent" :
    /\b(amanha)\b/.test(text) ? "tomorrow" : "unknown";
  return {
    summary: sanitizeTriageForAI(description).trim().replace(/\s+/g, " ").slice(0, 180),
    equipment,
    symptoms,
    urgency,
    nextStep: "A equipe vai revisar o relato e confirmar a modalidade adequada antes de qualquer atendimento.",
  };
}

/** Remove contact and access secrets before optional server-side AI refinement. */
export function sanitizeTriageForAI(description: string): string {
  return description
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[e-mail removido]")
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[documento removido]")
    .replace(/(?<!\d)(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d)/g, value =>
      value.replace(/\D/g, "").length >= 10 ? "[telefone removido]" : value)
    .replace(/\b(?:senha(?:\s+(?:de|do|da)\s+(?:acesso|login|sistema))?|password|token|c[oó]digo de acesso)\s*(?:[:=]|é|são)\s*[^\s,;]+/gi, "[dado de acesso removido]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, value => value.replace(/\D/g, "").length >= 13 ? "[cartão removido]" : value)
    .replace(/\b(?:rua|avenida|av\.?|travessa|tv\.?|alameda|rodovia|estrada|praça|praca)\s+[^,\n;]{2,80},?\s*(?:n[ºo\.]?\s*)?\d{1,6}\b/gi, "[endereço removido]")
    .slice(0, 1000);
}

const SIGNALS: Record<(typeof CATALOG_CATEGORIES)[number], string[]> = {
  computadores: ["computador", "notebook", "laptop", "pc", "hardware", "placa mae", "memoria ram", "tela azul"],
  software: ["windows", "formatar", "formatacao", "sistema operacional", "virus", "malware", "instalar programa", "software", "aplicativo", "backup"],
  redes: ["internet", "wi-fi", "wifi", "roteador", "rede sem fio", "fibra optica", "conectividade", "cabeamento", "switch"],
  impressoras: ["impressora", "impressao", "toner", "cartucho", "scanner", "multifuncional", "xerox"],
  cftv: ["camera de seguranca", "cameras", "cftv", "dvr", "nvr", "monitoramento", "alarme", "videoporteiro"],
  automacao: ["automacao", "casa inteligente", "smart home", "sensor inteligente", "controle remoto automatico"],
  eletrica: ["eletrica", "eletricista", "tomada", "disjuntor", "fiacao", "curto circuito", "quadro de energia", "lampada"],
  climatizacao: ["ar condicionado", "split", "climatizacao", "refrigeracao", "ventilacao", "evaporadora", "condensadora"],
  comunicacoes: ["telefonia", "telefone fixo", "pabx", "interfone", "ramal", "voip", "comunicacoes"],
  "design-grafico": ["design grafico", "arte final", "identidade visual", "banner", "panfleto", "logotipo", "grafica"],
};

const ALIASES: Record<string, string> = {
  "ar-condicionado": "climatizacao", automacao: "automacao", cftv: "cftv",
  computador: "computadores", comunicacoes: "comunicacoes", eletrica: "eletrica",
  grafica: "design-grafico", impressora: "impressoras",
};

export function categorySlug(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const key = normalized(input.trim());
  if ((CATALOG_CATEGORIES as readonly string[]).includes(key)) return key;
  return ALIASES[key] ?? null;
}

// No GPS/IP inference: these values must be explicitly present in the client's text.
export function extractDeclaredLocation(description: string): { city: string; region: string } {
  const cityMatch = description.match(
    /(?:moro\s+em|na\s+cidade\s+de|cidade\s*:|(?:estou|fica|atendimento)\s+em)\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ '-]{1,65}?)(?=[,.;]|\s+(?:no\s+bairro|na\s+regi[aã]o|e\s+(?:preciso|quero|estou)|com\s+|para\s+)|$)/i,
  );
  const neighborhoodMatch = description.match(
    /(?:no\s+bairro|bairro\s*:|na\s+regi[aã]o\s+de)\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ '-]{1,55}?)(?=[,.;]|\s+(?:e\s+|com\s+|para\s+)|$)/i,
  );
  return {
    city: cityMatch?.[1]?.trim().slice(0, 80) ?? "",
    region: neighborhoodMatch?.[1]?.trim().slice(0, 80) ?? "",
  };
}

/** Additional spelling and symptom vocabulary for the opt-in direct search.
 * Keys are existing catalogue slugs, not a second list of selectable services.
 * The legacy triage contract remains unchanged (including frozen LP consumers).
 */
const DISCOVERY_SYNONYMS: Partial<Record<(typeof CATALOG_CATEGORIES)[number], readonly string[]>> = {
  computadores: ["computadores", "notebooks", "laptops", "pcs", "microcomputador"],
  software: ["recuperar arquivos", "recuperacao de dados", "arquivos apagados", "perdi meus arquivos"],
  redes: ["wi fi", "redes", "rede empresarial", "rede local", "roteadores"],
  impressoras: ["impressoras", "nao imprime", "imprimir", "puxa papel", "papel atolado"],
  cftv: ["camera", "gravador de cameras", "seguranca eletronica"],
  climatizacao: ["ar condicionado", "ar condicionados"],
  comunicacoes: ["interfones", "ramais"],
};

/** Keep every matching category so a mixed symptom can show alternatives. */
export function discoverySignalCategories(description: string): string[] {
  const words = normalized(description).replace(/[-‐‑–—]/g, " ");
  return CATALOG_CATEGORIES.filter(category =>
    [...SIGNALS[category], ...(DISCOVERY_SYNONYMS[category] ?? [])].some(signal =>
      new RegExp("(^|[^a-z0-9])" + normalized(signal).replace(/[-‐‑–—]/g, " ") + "([^a-z0-9]|$)").test(words),
    ),
  );
}

export function triageLocally(description: string): LocalTriage {
  const words = normalized(description);
  const ranked = CATALOG_CATEGORIES.map((category, order) => ({
    category,
    order,
    matches: SIGNALS[category].filter((signal) =>
      new RegExp("(^|[^a-z0-9])" + normalized(signal) + "([^a-z0-9]|$)").test(words),
    ),
  })).sort((a, b) => b.matches.length - a.matches.length || a.order - b.order);
  const best = ranked[0] ?? { category: "Todas", matches: [] as string[] };
  const hasMatch = best.matches.length > 0 && best.matches.length > (ranked[1]?.matches.length ?? 0);
  const location = extractDeclaredLocation(description);
  return {
    ok: true,
    category: hasMatch ? best.category : "Todas",
    reason: hasMatch
      ? "Categoria sugerida pelas palavras do problema. Confirme os filtros antes de escolher o profissional."
      : "Não identificamos uma especialidade com segurança. Mostramos todas as categorias para você escolher.",
    city: location.city,
    region: location.region,
    keywords: hasMatch ? best.matches.slice(0, 4) : [],
    dossier: buildLocalTriageDossier(description),
  };
}
