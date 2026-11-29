import { normalizeChoice, rankChoices, type ChoiceOption } from "./searchable-options";
import { discoverySignalCategories } from "./problem-triage-local";
import { expandedDiscoveryCategories } from "./technical-expansion";
type Category = { slug: string; label: string; description?: string | null };
type Service = { slug: string; label: string; category_slug: string };

export function discoveryChoices(categories: readonly Category[], services: readonly Service[]): ChoiceOption[] {
  const labels = new Map(categories.map(category => [category.slug, category.label]));
  return [
    ...categories.map(category => ({ value: category.slug, label: category.label, keywords: category.description ?? "" })),
    ...services.filter(service => labels.has(service.category_slug)).map(service => ({
      value: "service:" + service.slug, label: service.label, detail: labels.get(service.category_slug), keywords: service.slug,
    })),
  ];
}

// Only normalize explicit, predictable variations used for ranking active labels.
// Do not guess equipment, manufacture a service, or submit the description.
const COMMON_WORDS = new Set(["meu", "minha", "meus", "minhas", "preciso", "quero", "uma", "uns", "para", "com", "sem", "nao", "esta", "estou", "problema", "servico", "tecnico", "desde", "hoje"]);
const ACTION_WORDS = new Set(["manutencao", "reparo", "instalacao", "configuracao", "montagem", "recuperacao"]);

function intentWords(text: string): Set<string> {
  const aliases: Record<string, string> = {
    notebooks: "notebook", laptops: "notebook", laptop: "notebook", pcs: "computador", pc: "computador",
    computadores: "computador", impressoras: "impressora", cameras: "camera", roteadores: "roteador",
    instalar: "instalacao", instalacoes: "instalacao", configurar: "configuracao",
    recuperar: "recuperacao", arquivos: "dados", arquivo: "dados",
    televisao: "tv", televisor: "tv", tvs: "tv", smartphones: "celular", smartphone: "celular", iphone: "celular",
    celulares: "celular", tablets: "tablet", ipad: "tablet", consoles: "console", videogames: "videogame",
    conserto: "reparo", consertar: "reparo", radios: "radio", monitores: "monitor",
  };
  return new Set(normalizeChoice(text).replace(/wi\s+fi/g, "wifi").split(/[^a-z0-9]+/)
    .filter(word => (word.length >= 3 || word === "pc" || word === "tv") && !COMMON_WORDS.has(word))
    .map(word => typeof aliases[word] === "string" ? aliases[word] : word));
}

/** Direct search keeps the literal autocomplete first. Natural language is a
 * suggestion only; the existing resolver accepts a confirmed catalogue value.
 * No changes to generic comboboxes, the frozen LPs or the paid triage fallback.
 */
export function rankDiscoverySuggestions(
  options: readonly ChoiceOption[], query: string, categories: readonly Category[], services: readonly Service[],
): ChoiceOption[] {
  const literal = rankChoices(options, query);
  if (literal.length || !query.trim()) return literal;
  const candidateCategories = expandedDiscoveryCategories(query, categories) ?? discoverySignalCategories(query);
  if (!candidateCategories.length) return [];
  const words = intentWords(query);
  const repair = /\b(?:nao liga|nao funciona|nao imprime|nao grava|parou|lento|lenta|travando|atolad[oa])\b/.test(normalizeChoice(query));
  const optionByValue = new Map(options.map(option => [option.value, option]));
  const groups = candidateCategories.flatMap(slug => {
    const category = categories.find(item => item.slug === slug);
    const categoryOption = optionByValue.get(slug);
    if (!category || !categoryOption) return [];
    const relevant = services.filter(service => service.category_slug === slug).flatMap(service => {
      const option = optionByValue.get("service:" + service.slug);
      if (!option) return [];
      const terms = intentWords(service.label + " " + service.slug);
      const overlaps = [...terms].filter(term => words.has(term));
      // Require a matching subject, not just a generic verb; do not suggest
      // assembly/installation as a solution to an already broken device.
      if (!overlaps.some(term => !ACTION_WORDS.has(term))) return [];
      const maintenance = terms.has("manutencao") || terms.has("reparo");
      if (repair && !maintenance && (terms.has("instalacao") || terms.has("montagem"))) return [];
      const score = overlaps.length + (repair && maintenance ? 2 : 0);
      return [{ option, score }];
    }).sort((a, b) => b.score - a.score);
    // A tie between different specific services is not a diagnosis.
    const best = relevant[0];
    return [{ category: categoryOption, service: best && best.score > (relevant[1]?.score ?? 0) ? best.option : undefined }];
  });
  // One specific suggestion per category plus category alternatives. Preserve
  // every matched category before filling the limited list with services.
  const selectedCategories = groups.map(group => group.category);
  const specific = groups.flatMap(group => group.service ? [group.service] : []);
  return groups.length === 1
    ? [...specific, ...selectedCategories].slice(0, 8)
    : [...selectedCategories, ...specific].slice(0, 8);
}

/** Submission is a deliberate confirmation only for unambiguous catalogue matches.
 * Unknown or ambiguous text must never silently become a nationwide/all-service search. */
export function resolveDiscoveryChoice(
  options: readonly ChoiceOption[], typed: string, selected: string,
  categories: readonly Category[], services: readonly Service[],
): { especialidade: string; servico: string } | null {
  const text = normalizeChoice(typed);
  if (!text && !selected) return { especialidade: "Todas", servico: "" };
  const confirmed = options.find(option => option.value === selected && (!text || normalizeChoice(option.label) === text));
  const exact = options.filter(option => normalizeChoice(option.label) === text);
  const ranked = rankChoices(options, typed);
  const option = confirmed ?? (exact.length === 1 ? exact[0] : ranked.length === 1 ? ranked[0] : undefined);
  if (!option) return null;
  if (option.value.startsWith("service:")) {
    const service = services.find(item => "service:" + item.slug === option.value);
    return service && categories.some(category => category.slug === service.category_slug)
      ? { especialidade: service.category_slug, servico: service.slug } : null;
  }
  return categories.some(category => category.slug === option.value)
    ? { especialidade: option.value, servico: "" } : null;
}
