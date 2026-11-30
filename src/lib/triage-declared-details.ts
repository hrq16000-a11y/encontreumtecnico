import { sanitizeTriageForAI } from "./problem-triage-local";

/** Evidence from the visitor's own words, never a model-generated diagnosis.
 * These optional details supplement only the official Home prepared intake.
 * Ambiguous or sensitive captures are omitted, not guessed. */
export type DeclaredTriageDetails = {
  brand?: string;
  model?: string;
  error?: string;
  context?: "Residencial" | "Comercial" | "Empresarial";
};
type Row = { label: string; value: string };

const sensitive = /\b(?:senha|password|token|cpf|cnpj|cart[aã]o|credenciais?|api[_ -]?key|e-mail|email|telefone|whatsapp|endere[cç]o|rua|avenida|cep|serial|imei)\b|https?:|www\.|[@<>\[\]{}]|(?:\d[\s.-]?){7,}/iu;
const uncertain = /\b(?:talvez|acho|possivelmente|desconhecid[oa]|n[aã]o sei|n[aã]o informado|n[aã]o lembro|n[aã]o tenho certeza|a confirmar|ou)\b/iu;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function clean(value: string, max: number): string | undefined {
  const trimmed = value.trim().replace(/^["“']|["”']$/g, "").trim();
  if (!trimmed || trimmed.length > max || sensitive.test(trimmed) || uncertain.test(trimmed) ||
      sanitizeTriageForAI(trimmed) !== trimmed || !/^[\p{L}\p{N}][\p{L}\p{N} ._+&/'()\-:!?]*$/u.test(trimmed)) return undefined;
  return trimmed.replace(/\s+/g, " ");
}
function unique(values: (string | undefined)[]): string | undefined {
  const found = new Map<string,string>();
  for (const value of values) if (value) found.set(normalize(value), value);
  return found.size === 1 ? found.values().next().value : undefined;
}
function tagged(text: string, label: string, max: number): (string | undefined)[] {
  // Delimit a full field; don't silently truncate a long free-text capture.
  const expression = new RegExp("(?:^|[\\s;,])(?:" + label + ")\\s*:\\s*([^\\r\\n;,.]{1," + max + "})(?=$|[\\r\\n;,.])", "giu");
  return Array.from(text.matchAll(expression), match => clean(match[1] ?? "", max));
}
const deviceBrand = /\b(?:meu|minha|nosso|nossa)\s+(?:celular|smartphone|notebook|laptop|computador|impressora|roteador|televis[aã]o|tv|monitor|scanner|tablet|c[aâ]mera)\s+(?:da marca\s+)?(Samsung|Motorola|Xiaomi|Apple|Dell|Lenovo|HP|Epson|Canon|Brother|Asus|Acer|Intelbras|Sony|Philips|Positivo|LG|TP-Link)\b(?:\s+((?=[\p{L}\p{N}-]*\p{L})(?=[\p{L}\p{N}-]*\d)[\p{L}\p{N}][\p{L}\p{N}-]{1,19})(?![\p{L}\p{N}-]))?/giu;
const contexts = new Map<string, NonNullable<DeclaredTriageDetails["context"]>>([
  ["residencial","Residencial"], ["casa","Residencial"], ["comercial","Comercial"], ["loja","Comercial"],
  ["empresarial","Empresarial"], ["empresa","Empresarial"],
]);

export function extractDeclaredTriageDetails(description: string): DeclaredTriageDetails {
  // Do not capture from a redaction placeholder or from unbounded input.
  const original = description.trim();
  if (original.length > 1000) return {};
  const text = sanitizeTriageForAI(original);
  // Redaction can expand the input; don't extract from a clipped boundary.
  if (text.length === 1000 && text !== original) return {};
  const devices = Array.from(text.matchAll(deviceBrand));
  const brand = unique([...tagged(text, "marca", 40), ...devices.map(match => clean(match[1] ?? "", 40))]);
  const model = unique([...tagged(text, "modelo", 60), ...devices.map(match => clean(match[2] ?? "", 60))]);
  const errorCodes = Array.from(text.matchAll(/\b(?:c[oó]digo de erro|erro)\s+([a-z0-9][a-z0-9-]{1,19})(?![a-z0-9-])/gi),
    match => /\d/.test(match[1] ?? "") ? clean(match[1] ?? "", 100) : undefined);
  const error = unique([...tagged(text, "erro|c[oó]digo de erro|mensagem de erro", 100), ...errorCodes]);
  const explicitContexts = tagged(text, "contexto|uso|ambiente", 30).map(v => v ? contexts.get(normalize(v)) : undefined);
  // Common first-person location/purpose phrases are evidence only if not
  // accompanied by a negated or uncertain context in the same description.
  const naturalContexts = /\b(?:n[aã]o|nunca|talvez)\s+(?:[ée]|fica|serve|seria|foi|seja|uso|utilizo|trabalho|preciso|quero)\s*(?:para|na|no|em)\b/iu.test(text)
    ? [] : Array.from(text.matchAll(/\b(?:na|para)\s+(?:minha|nossa)\s+(casa|loja|empresa)\b/giu), match => contexts.get(normalize(match[1] ?? "")));
  const context = unique([...explicitContexts, ...naturalContexts]) as DeclaredTriageDetails["context"];
  // If multiple devices or models were explicitly named, don't pair a model or
  // brand to the wrong equipment. Uncertain fields are intentionally absent.
  const distinctDevices = new Set(devices.map(match => normalize(match[1] ?? "") + "/" + normalize(match[2] ?? "")));
  const ambiguousDevice = distinctDevices.size > 1 || devices.some(match => /^\s+ou\b/iu.test(text.slice((match.index ?? 0) + match[0].length)));
  return {
    ...(brand && !ambiguousDevice ? {brand} : {}),
    ...(model && !ambiguousDevice ? {model} : {}),
    ...(error ? {error} : {}),
    ...(context ? {context} : {}),
  };
}
export function declaredTriageRows(description: string): Row[] {
  const d = extractDeclaredTriageDetails(description);
  return [
    ...(d.brand ? [{label: "Marca relatada", value: d.brand}] : []),
    ...(d.model ? [{label: "Modelo relatado", value: d.model}] : []),
    ...(d.error ? [{label: "Erro relatado", value: d.error}] : []),
    ...(d.context ? [{label: "Contexto relatado", value: d.context}] : []),
  ];
}
