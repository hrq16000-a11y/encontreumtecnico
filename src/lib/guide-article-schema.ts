import type { PublicGuide } from "./public-guides";

/** The guide is a visible article within the category, not a separate indexable URL. */
export function buildGuideArticleSchema(guide: PublicGuide, canonical: string, image: string) {
  return {
    "@type": "Article",
    "@id": canonical + "#orientacoes-da-especialidade",
    headline: guide.title,
    description: guide.description,
    inLanguage: "pt-BR",
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt,
    image,
    isPartOf: { "@id": canonical },
    publisher: { "@type": "Organization", name: "Encontre um Técnico" },
  } as const;
}
