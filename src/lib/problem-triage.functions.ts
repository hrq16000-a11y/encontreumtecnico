import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  CATALOG_CATEGORIES, categorySlug, extractDeclaredLocation, sanitizeTriageForAI, triageLocally,
  type TriageDossier,
} from "./problem-triage-local";

export type TriageResult =
  | { ok: true; category: string; reason: string; city: string; region: string; keywords: string[]; dossier: TriageDossier }
  | { ok: false; error: string };

// The free, deterministic classifier is always available. Optional AI refinement
// must never be a prerequisite for using the directory or consume gateway credits
// when the service has no configured key.
export const triageProblem = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ description: z.string().trim().min(10).max(1000) }).parse(data))
  .handler(async ({ data }): Promise<TriageResult> => {
    const fallback = triageLocally(data.description);
    // A unique local match does not need a paid gateway request.
    if (fallback.category !== "Todas" || !process.env["LOVABLE_API_KEY"]) return fallback;

    try {
      const { generateResponse } = await import("@lovable.dev/ai-gateway");
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        reasoning: { effort: "low" },
        instructions:
          "Classifique o problema técnico e prepare um dossiê curto para a equipe. Use somente sinais explícitos no relato. Responda com um slug exatamente da lista fornecida; se incerto, use 'Todas'. Não invente cidade, bairro, equipamento, causa, preço, disponibilidade, contato ou GPS. O resumo deve ser fiel e não pode afirmar diagnóstico. Equipamento e sintomas só podem ser preenchidos quando citados. Urgência só pode ser marcada quando o visitante disser explicitamente; caso contrário use 'unknown'. O próximo passo deve ser seguro e genérico, sem instruir abertura de aparelhos, reparos elétricos ou procedimentos arriscados. Não repita dados pessoais ou segredos.",
        input: [{ role: "user", content: sanitizeTriageForAI(data.description) }],
        text: {
          format: {
            type: "json_schema",
            name: "triage",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["category", "reason", "city", "region", "keywords", "summary", "equipment", "symptoms", "urgency", "next_step"],
              properties: {
                category: { type: "string", enum: [...CATALOG_CATEGORIES, "Todas"] },
                reason: { type: "string" },
                city: { type: "string" },
                region: { type: "string" },
                keywords: { type: "array", items: { type: "string" } },
                summary: { type: "string" },
                equipment: { type: "string" },
                symptoms: { type: "array", items: { type: "string" } },
                urgency: { type: "string", enum: ["urgent", "tomorrow", "flexible", "unknown"] },
                next_step: { type: "string" },
              },
            },
          },
        },
      });
      let output = "";
      for (const item of res.output ?? []) {
        if (item.type === "message") {
          for (const part of item.content) {
            if (part.type === "output_text") output += part.text;
          }
        }
      }
      const parsed = JSON.parse(output) as Record<string, unknown>;
      const category = parsed["category"] === "Todas" ? "Todas" : categorySlug(parsed["category"]);
      if (!category) return fallback;
      // Never trust model-generated geography; only explicit statements may
      // populate location filters. The local extractor enforces this rule.
      const declared = extractDeclaredLocation(data.description);
      const urgency = parsed["urgency"];
      const dossier: TriageDossier = {
        summary: typeof parsed["summary"] === "string" ? parsed["summary"].trim().slice(0, 180) : fallback.dossier.summary,
        equipment: typeof parsed["equipment"] === "string" ? parsed["equipment"].trim().slice(0, 80) : fallback.dossier.equipment,
        symptoms: Array.isArray(parsed["symptoms"])
          ? parsed["symptoms"].filter((item): item is string => typeof item === "string").slice(0, 4).map(item => item.trim().slice(0, 60)).filter(Boolean)
          : fallback.dossier.symptoms,
        urgency: urgency === "urgent" || urgency === "tomorrow" || urgency === "flexible" || urgency === "unknown"
          ? urgency : fallback.dossier.urgency,
        nextStep: typeof parsed["next_step"] === "string" ? parsed["next_step"].trim().slice(0, 180) : fallback.dossier.nextStep,
      };
      return {
        ok: true,
        category,
        reason: typeof parsed["reason"] === "string" ? parsed["reason"].slice(0, 180) : fallback.reason,
        city: declared.city,
        region: declared.region,
        keywords: Array.isArray(parsed["keywords"])
          ? parsed["keywords"].filter((k): k is string => typeof k === "string").slice(0, 4).map((k) => k.slice(0, 40))
          : fallback.keywords,
        dossier,
      };
    } catch (error) {
      // Gateway outage, invalid model response and quota errors must not break
      // the core search experience. Do not leak request text into logs.
      console.warn("Triage gateway unavailable; local classifier used", error instanceof Error ? error.name : "unknown");
      return fallback;
    }
  });
