import { serviceSlug } from "./service-taxonomy";
import { normalizeChoice } from "./searchable-options";
import {
  buildLocalTriageDossier,
  discoverySignalCategories,
  extractDeclaredLocation,
  type LocalTriage,
} from "./problem-triage-local";

type ProposedService = { label: string; description: string };
type ProposedFamily = {
  label: string;
  description: string;
  signals: readonly string[];
  services: readonly ProposedService[];
};
const service = (label: string, description: string): ProposedService => ({ label, description });

/** Editorial roadmap and admin presets, NOT an active catalogue or provider claim.
 * The existing Supabase catalogue remains the sole authority for public choices. */
const families: readonly ProposedFamily[] = [
  {
    label: "TVs e monitores",
    description: "Diagnóstico, reparo de áudio e imagem e configuração de televisores e monitores.",
    signals: [
      "tv",
      "tvs",
      "televisao",
      "televisoes",
      "televisor",
      "televisores",
      "smart tv",
      "monitor",
      "monitores",
    ],
    services: [
      service(
        "Conserto de TV",
        "Diagnóstico de falhas de imagem, alimentação e funcionamento do televisor.",
      ),
      service(
        "Conserto de monitores",
        "Avaliação de funcionamento, imagem e alimentação de monitores.",
      ),
      service(
        "Instalação e configuração de TV",
        "Instalação e configuração no endereço do cliente; confirme a estrutura e os acessórios necessários.",
      ),
    ],
  },
  {
    label: "Celulares e tablets",
    description: "Assistência técnica de smartphones, tablets e respectivos componentes.",
    signals: [
      "celular",
      "celulares",
      "smartphone",
      "smartphones",
      "iphone",
      "ipad",
      "tablet",
      "tablets",
      "telemovel",
    ],
    services: [
      service(
        "Conserto de celular",
        "Diagnóstico e reparo de smartphones, conforme modelo e defeito.",
      ),
      service(
        "Conserto de tablet",
        "Avaliação de falhas de tablets, inclusive tela, carregamento e funcionamento.",
      ),
      service(
        "Troca de tela de celular",
        "Avaliação do display ou toque e compatibilidade da peça.",
      ),
      service(
        "Troca de bateria de celular",
        "Avaliação de autonomia, carregamento e compatibilidade da bateria.",
      ),
      service(
        "Reparo de conector de carregamento",
        "Diagnóstico do conector de carregamento de smartphones e tablets, conforme modelo.",
      ),
    ],
  },
  {
    label: "Áudio e som",
    description:
      "Reparo de equipamentos de áudio domésticos e profissionais, incluindo rádios e sistemas de som.",
    signals: [
      "radio",
      "radios",
      "aparelho de som",
      "caixa de som",
      "caixas de som",
      "soundbar",
      "amplificador",
      "receiver",
      "home theater",
      "fone de ouvido",
      "mesa de som",
      "vitrola",
    ],
    services: [
      service(
        "Conserto de rádio",
        "Diagnóstico de recepção e funcionamento de aparelhos de rádio.",
      ),
      service(
        "Conserto de aparelho de som",
        "Avaliação de falhas de áudio, alimentação e conexões.",
      ),
      service(
        "Conserto de caixas de som",
        "Avaliação de caixas passivas ou ativas e componentes compatíveis.",
      ),
      service(
        "Conserto de home theater e soundbar",
        "Diagnóstico de áudio, conexões e funcionamento do sistema.",
      ),
      service(
        "Conserto de amplificador",
        "Avaliação de amplificadores, receivers e equipamentos de áudio compatíveis.",
      ),
    ],
  },
  {
    label: "Videogames e consoles",
    description: "Diagnóstico e reparo de consoles, controles e acessórios de jogos.",
    signals: [
      "videogame",
      "videogames",
      "video game",
      "console",
      "consoles",
      "playstation",
      "ps4",
      "ps5",
      "xbox",
      "nintendo switch",
    ],
    services: [
      service(
        "Conserto de videogame",
        "Diagnóstico e reparo corretivo de consoles com falhas de inicialização, imagem ou funcionamento.",
      ),
      service(
        "Manutenção de console",
        "Manutenção preventiva de consoles, como limpeza e inspeção, conforme equipamento.",
      ),
      service(
        "Conserto de controle de videogame",
        "Diagnóstico de controles, botões, conectividade e alimentação.",
      ),
    ],
  },
  {
    label: "Eletrônicos e equipamentos",
    description:
      "Reparos especializados de outros dispositivos eletrônicos, sem confundir com câmeras de segurança.",
    signals: [
      "camera fotografica",
      "camera digital",
      "fotografica",
      "projetor",
      "datashow",
      "data show",
      "dvd",
      "blu ray",
      "smartwatch",
      "relogio inteligente",
      "nobreak",
      "no break",
    ],
    services: [
      service(
        "Conserto de câmera fotográfica",
        "Diagnóstico de câmeras fotográficas e seus componentes.",
      ),
      service(
        "Conserto de projetor",
        "Diagnóstico de projeção, imagem e funcionamento do equipamento.",
      ),
      service(
        "Conserto de DVD e Blu-ray",
        "Avaliação de reprodução, alimentação e falhas do aparelho.",
      ),
      service(
        "Conserto de smartwatch",
        "Diagnóstico de relógios inteligentes e componentes compatíveis.",
      ),
      service("Manutenção de nobreak", "Avaliação de alimentação e funcionamento de no-breaks."),
    ],
  },
];
export const TECHNICAL_EXPANSION = families.map((family, index) => ({
  ...family,
  slug: serviceSlug(family.label),
  displayOrder: 110 + index * 10,
  services: family.services.map((entry, order) => ({
    ...entry,
    slug: serviceSlug(entry.label),
    categorySlug: serviceSlug(family.label),
    displayOrder: (order + 1) * 10,
  })),
}));

export const EXPANSION_IMPRESSORAS = [
  service(
    "Manutenção de impressora laser",
    "Avaliação de impressão a laser, alimentação de papel e qualidade.",
  ),
  service(
    "Manutenção de impressora jato de tinta",
    "Avaliação de falhas de impressão e alimentação de papel.",
  ),
  service(
    "Manutenção de impressora térmica",
    "Diagnóstico de impressão térmica, inclusive para pontos de venda.",
  ),
  service(
    "Manutenção de impressora 3D",
    "Avaliação de funcionamento, extrusão, calibração e compatibilidade.",
  ),
  service("Conserto de scanner", "Diagnóstico de digitalização e conexão."),
].map((entry, index) => ({
  ...entry,
  slug: serviceSlug(entry.label),
  categorySlug: "impressoras",
  displayOrder: 110 + index * 10,
}));

function containsTerm(text: string, term: string): boolean {
  return new RegExp("(^|[^a-z0-9])" + normalizeChoice(term) + "([^a-z0-9]|$)").test(text);
}

/** null = no expansion intent; [] = recognized but no active match.
 * Explicit new equipment must not be relabelled as generic TI or redes. */
export function expandedDiscoveryCategories(
  description: string,
  active: readonly { slug: string }[],
): string[] | null {
  const text = normalizeChoice(description);
  const matched = TECHNICAL_EXPANSION.filter((family) =>
    family.signals.some((signal) => containsTerm(text, signal)),
  );
  if (!matched.length) return null;
  const candidates = matched.map((family) => family.slug);
  const separateKnownEquipment: Record<string, readonly string[]> = {
    computadores: ["computador", "computadores", "notebook", "notebooks", "laptop", "pc"],
    impressoras: ["impressora", "impressoras", "scanner"],
    redes: ["roteador", "roteadores", "modem"],
    cftv: ["camera de seguranca", "cameras de seguranca", "cftv", "dvr", "nvr"],
    climatizacao: ["ar condicionado", "split"],
    comunicacoes: ["interfone", "pabx", "telefone fixo"],
  };
  for (const slug of discoverySignalCategories(description)) {
    if (separateKnownEquipment[slug]?.some((term) => containsTerm(text, term)))
      candidates.push(slug);
  }
  const activeSlugs = new Set(active.map((item) => item.slug));
  return [...new Set(candidates)].filter((slug) => activeSlugs.has(slug));
}

/** Home-only, zero-credit recognition. Ambiguity never auto-selects a category. */
export function expandedLocalTriage(
  description: string,
  active: readonly { slug: string }[],
): LocalTriage | null {
  const matched = expandedDiscoveryCategories(description, active);
  if (matched === null) return null;
  // A known inactive device in a mixed request is not silently discarded.
  const allCandidates =
    expandedDiscoveryCategories(description, [
      ...TECHNICAL_EXPANSION,
      ...discoverySignalCategories(description).map((slug) => ({ slug })),
    ]) ?? [];
  const category = matched.length === 1 && allCandidates.length === 1 ? matched[0]! : "Todas";
  return {
    ok: true,
    category,
    ...extractDeclaredLocation(description),
    keywords: [],
    dossier: buildLocalTriageDossier(description),
    reason:
      category === "Todas"
        ? "Não há uma especialidade ativa única para este problema. Escolha o serviço ou peça orientação."
        : "Especialidade sugerida pelo equipamento informado; confirme antes de buscar um profissional.",
  };
}

export const EXPANSION_SERVICES = [
  ...TECHNICAL_EXPANSION.flatMap((family) => family.services),
  ...EXPANSION_IMPRESSORAS,
];
export function expansionCategorySlug(value: string): string | null {
  return TECHNICAL_EXPANSION.some((family) => family.slug === value) ? value : null;
}
