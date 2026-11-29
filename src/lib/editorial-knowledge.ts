import { getGuideFaqs, type GuideFaq } from "./guide-faqs";
import { GUIDES, type PublicGuide } from "./public-guides";
import {
  getEnrichedServiceCategory,
  getRelatedServiceCategories,
  SERVICE_CATEGORIES,
} from "./service-catalog";

/**
 * Read-only bridge for the future knowledge workspace. The canonical service
 * page remains the source of truth. Nothing here reads customer records,
 * changes published content, or grants access to administrative drafts.
 */
export type EditorialKnowledgeRecord = {
  readonly id: string;
  readonly kind: "guide";
  readonly canonicalPath: string;
  readonly sourcePath: "src/lib/public-guides.ts" | "src/lib/service-specialty-content.ts";
  readonly status: "existing_editorial";
  readonly guide: PublicGuide;
  readonly faqs: readonly GuideFaq[];
  readonly relatedCanonicalPaths: readonly string[];
};

/** Only the currently enriched, real service pages; no fabricated records. */
export function listEditorialKnowledge(): readonly EditorialKnowledgeRecord[] {
  return SERVICE_CATEGORIES.flatMap((category): EditorialKnowledgeRecord[] => {
    const enriched = getEnrichedServiceCategory(category.slug);
    if (!enriched) return [];
    const { guide } = enriched;

    return [{
      id: guide.slug,
      kind: "guide",
      canonicalPath: "/servicos/" + category.slug,
      sourcePath: GUIDES.some((entry) => entry.slug === guide.slug)
        ? "src/lib/public-guides.ts"
        : "src/lib/service-specialty-content.ts",
      status: "existing_editorial",
      guide,
      faqs: getGuideFaqs(guide.slug),
      relatedCanonicalPaths: getRelatedServiceCategories(category.slug).map(
        (related) => "/servicos/" + related.slug,
      ),
    }];
  });
}
