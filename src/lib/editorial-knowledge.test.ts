import { describe, expect, it } from "vitest";
import { getGuideFaqs, GUIDE_FAQS } from "./guide-faqs";
import { GUIDES } from "./public-guides";
import {
  ENRICHED_CATEGORY_PATHS,
  getEnrichedServiceCategory,
  SERVICE_CATEGORIES,
} from "./service-catalog";
import { SPECIALTY_CONTENT } from "./service-specialty-content";
import { listEditorialKnowledge } from "./editorial-knowledge";

describe("read-only editorial knowledge inventory", () => {
  it("uses only enriched canonical service pages without duplicates", () => {
    const records = listEditorialKnowledge();
    expect(records.length).toBeGreaterThan(0);
    expect(records.map((record) => record.canonicalPath)).toEqual(ENRICHED_CATEGORY_PATHS);
    expect(new Set(records.map((record) => record.id)).size).toBe(records.length);
    expect(new Set(records.map((record) => record.canonicalPath)).size).toBe(records.length);
    expect(records.every((record) => record.status === "existing_editorial")).toBe(true);
    expect(records.every((record) => record.canonicalPath.startsWith("/servicos/"))).toBe(true);
  });

  it("preserves exact guide data, dates, and original source paths", () => {
    const records = listEditorialKnowledge();
    for (const category of SERVICE_CATEGORIES) {
      const source = getEnrichedServiceCategory(category.slug);
      const record = records.find((entry) => entry.canonicalPath === "/servicos/" + category.slug);
      if (!source) {
        expect(record).toBeUndefined();
        continue;
      }
      expect(record?.guide).toBe(source.guide);
      expect(record?.id).toBe(source.guide.slug);
      expect(record?.guide.publishedAt).toBe(source.guide.publishedAt);
      expect(record?.guide.updatedAt).toBe(source.guide.updatedAt);
      const sourcePath = GUIDES.includes(source.guide)
        ? "src/lib/public-guides.ts"
        : "src/lib/service-specialty-content.ts";
      if (sourcePath === "src/lib/service-specialty-content.ts") {
        expect(SPECIALTY_CONTENT).toContain(source.guide);
      }
      expect(record?.sourcePath).toBe(sourcePath);
      expect(record).not.toHaveProperty("author");
      expect(record).not.toHaveProperty("reviewedAt");
    }
  });

  it("uses editorial FAQs without inventing questions or rewriting answers", () => {
    const records = listEditorialKnowledge();
    const indexedFaqSlugs = records.filter((record) => record.faqs.length > 0)
      .map((record) => record.id).sort();
    expect(indexedFaqSlugs).toEqual(Object.keys(GUIDE_FAQS).sort());
    for (const record of records) {
      expect(record.faqs).toEqual(getGuideFaqs(record.id));
    }
  });

  it("relates only existing canonical pages, never itself or arbitrary URLs", () => {
    const records = listEditorialKnowledge();
    const paths = new Set(records.map((record) => record.canonicalPath));
    for (const record of records) {
      expect(new Set(record.relatedCanonicalPaths).size).toBe(record.relatedCanonicalPaths.length);
      for (const path of record.relatedCanonicalPaths) {
        expect(paths.has(path)).toBe(true);
        expect(path).not.toBe(record.canonicalPath);
      }
    }
  });
});
