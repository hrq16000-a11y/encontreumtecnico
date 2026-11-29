import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildGuideFaqSchema } from "./guide-faq-schema";
import { getGuideFaqs } from "./guide-faqs";
import { SERVICE_CATEGORIES, getEnrichedServiceCategory } from "./service-catalog";
import { SITE } from "./public-sitemap";

describe("JSON-LD FAQ das especialidades públicas (R22)", () => {
  it("serializa os pares editoriais exibidos, com IDs canônicos únicos e sem duplicações", () => {
    const ids = new Set<string>();
    let total = 0;
    for (const category of SERVICE_CATEGORIES) {
      const entry = getEnrichedServiceCategory(category.slug);
      if (!entry) continue;
      const canonical = SITE + "/servicos/" + category.slug;
      const faqs = getGuideFaqs(entry.guide.slug);
      const schema = buildGuideFaqSchema(entry.guide.slug, canonical);
      expect(schema, category.slug).not.toBeNull();
      if (!schema) throw new Error("FAQ ausente: " + category.slug);
      expect(JSON.parse(JSON.stringify(schema))).toEqual({
        "@type": "FAQPage",
        "@id": canonical + "#perguntas-frequentes",
        inLanguage: "pt-BR",
        isPartOf: { "@id": canonical },
        mainEntity: faqs.map(faq => ({
          "@type": "Question", name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      });
      expect(schema.mainEntity).toHaveLength(4);
      expect(ids.has(schema["@id"])).toBe(false);
      ids.add(schema["@id"]);
      const questions = new Set<string>();
      for (const question of schema.mainEntity) {
        expect(question.name.trim().length).toBeGreaterThan(0);
        expect(question.acceptedAnswer.text.trim().length).toBeGreaterThan(0);
        expect(questions.has(question.name)).toBe(false);
        questions.add(question.name);
      }
      total += schema.mainEntity.length;
    }
    expect(ids.size).toBe(8);
    expect(total).toBe(32);
  });

  it("não emite FAQ sem conteúdo nem cria rota nova", () => {
    expect(buildGuideFaqSchema("inexistente", SITE + "/servicos/inexistente")).toBeNull();
    const route = readFileSync("src/routes/servicos.$categoria.tsx", "utf8");
    const visible = readFileSync("src/components/guide-reading-tools.tsx", "utf8");
    expect(route).toContain('const faqSchema = buildGuideFaqSchema(guide.slug, canonical);');
    expect(route).toContain('...(faqSchema ? [faqSchema] : [])');
    expect(route).toContain('"@context": "https://schema.org"');
    expect(route).toContain('"@graph":');
    expect(route).toContain('"@type": "CollectionPage"');
    expect(route).toContain('"@type": "BreadcrumbList"');
    expect(route).toContain('hasPart: buildGuideArticleSchema(');
    expect(route).toContain("<GuideFrequentlyAskedQuestions guide={guide} />");
    expect(visible).toContain("getGuideFaqs(guide.slug)");
    expect(visible).toContain('id="perguntas-frequentes"');
    expect(visible).toContain("{faq.question}");
    expect(visible).toContain("{faq.answer}");
    expect(visible).not.toContain("FAQPage");
  });
});
