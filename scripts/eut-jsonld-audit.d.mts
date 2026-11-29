export function auditJsonLdDocument(document: Document, options: {
  canonical: string;
  requiredTypes?: string[];
  forbiddenTypes?: string[];
  checkVisibleFaq?: boolean;
}): { errors: string[]; counts: Record<string, number>; scripts: number };
