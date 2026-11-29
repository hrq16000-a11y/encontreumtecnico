import { getGuideFaqs } from "./guide-faqs";

/** Describe only the FAQs rendered by GuideFrequentlyAskedQuestions on this page. */
export function buildGuideFaqSchema(guideSlug: string, canonical: string) {
  const faqs = getGuideFaqs(guideSlug);
  if (!faqs.length) return null;
  return {
    "@type": "FAQPage",
    "@id": canonical + "#perguntas-frequentes",
    inLanguage: "pt-BR",
    isPartOf: { "@id": canonical },
    mainEntity: faqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  } as const;
}
