import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import { triageLocally } from "@/lib/problem-triage-local";
import { readUiTextDraft, saveUiTextDraft } from "@/lib/unsent-ui-draft";
import { useServerFn } from "@tanstack/react-start";
import { triageProblem, type TriageResult } from "../lib/problem-triage.functions";
import { openFreeHelp } from "@/lib/free-search-help";
import { buildTriageHandoff, triageAreaCandidate, type TriageHomeArea } from "@/lib/triage-handoff";
import { useMunicipalities } from "@/hooks/use-municipalities";
import { useNationalMunicipalities } from "@/hooks/use-national-municipalities";
import { exactMunicipality } from "@/lib/service-locality";
import type { ActiveCategory } from "@/hooks/use-active-categories";
import type { ActiveService } from "@/hooks/use-active-services";

import { expandedLocalTriage } from "@/lib/technical-expansion";
import { suggestServiceModality } from "@/lib/service-modality-contract";

const PROBLEM_EXAMPLES = [
  "Meu celular travou",
  "Meu computador está lento",
  "Minha impressora não funciona",
  "Minha internet está caindo",
  "Preciso instalar um equipamento",
  "Preciso de suporte para minha empresa",
] as const;

export function ProblemAssistant({ categories, services, catalogLoading, homeArea }: {
  categories: readonly ActiveCategory[]; services: readonly ActiveService[];
  catalogLoading: boolean; homeArea?: TriageHomeArea | undefined;
}) {
  const triage = useServerFn(triageProblem);
  const [description, setDescription] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setDescription(readUiTextDraft("problem")?.["description"] ?? "");
    setDraftReady(true);
  }, []);
  useEffect(() => {
    if (!draftReady) return;
    saveUiTextDraft("problem", { description });
  }, [draftReady, description]);
  const [result, setResult] = useState<TriageResult | null>(null);
  const [pendingHandoff, setPendingHandoff] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const processing = loading || pendingHandoff;

  const candidate: TriageHomeArea = result?.ok ? triageAreaCandidate(result, description, homeArea) : { city: "", uf: "" };
  const resolveCity = Boolean(candidate.city && !candidate.uf);
  const { items: nationalMunicipalities, loading: resolvingCity } = useNationalMunicipalities(resolveCity);
  const resolved = resolveCity ? exactMunicipality(nationalMunicipalities, candidate.city) : null;
  const area: TriageHomeArea = resolved ? { city: resolved.name, uf: resolved.uf, source: "manual" } : candidate;
  const { cities, loading: citiesLoading } = useMunicipalities(area.uf);
  const handoff = result?.ok ? buildTriageHandoff(result, description, area, categories, services, cities) : null;
  const preparing = catalogLoading || citiesLoading || resolvingCity;

  useEffect(() => {
    if (!pendingHandoff || !result?.ok || !handoff || preparing) return;
    openFreeHelp({
      ...handoff.context,
      mode: "managed",
      draftScope: "portal-home-sintoma",
      triagePrepared: true,
      service: handoff.label || "Outro serviço",
      initialProblem: description.trim(),
      triageDossier: result.dossier,
      modalityGuidance: suggestServiceModality(result.category, description),
    });
    setPendingHandoff(false);
  }, [pendingHandoff, result, handoff, preparing, description]);

  function updateDescription(value: string) {
    setResult(null);
    setPendingHandoff(false);
    saveUiTextDraft("problem", { description: value });
    setDescription(value);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setResult({ ok: false, error: "Descreva o problema com pelo menos 10 caracteres." });
      return;
    }
    if (processing || catalogLoading) return;
    trackDiscoveryEvent("triage_started");
    setLoading(true);
    setPendingHandoff(false);
    setResult(null);
    try {
      const r = expandedLocalTriage(description, categories) ??
        await triage({ data: { description } }).catch(() => triageLocally(description));
      setResult(r);
      if (r.ok) {
        trackDiscoveryEvent("triage_completed");
        if (r.category !== "Todas") trackDiscoveryEvent("specialty_suggested");
        setPendingHandoff(true);
      }
    } catch {
      setResult({ ok: false, error: "Não foi possível analisar o problema agora. Tente novamente." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-lg sm:p-5">
      <div className="flex items-center gap-2 text-primary">
        <Sparkles className="h-5 w-5" aria-hidden="true" />
        <span className="text-xs font-bold uppercase tracking-wider">Assistente inteligente de atendimento</span>
      </div>
      <h2 className="mt-2 text-xl font-bold tracking-tight text-card-foreground sm:text-2xl">Qual problema você precisa resolver hoje?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Conte o que está acontecendo. Vamos organizar sua necessidade e preparar o atendimento.
      </p>
      {!draftReady ? (
        <p role="status" aria-live="polite" aria-busy="true" className="mt-4 rounded-md bg-muted p-4 text-sm text-muted-foreground">
          Recuperando sua descrição…
        </p>
      ) : (
        <form onSubmit={onSubmit} aria-busy={processing} className="mt-4 rounded-2xl border border-input bg-background p-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 motion-safe:transition-colors sm:p-4">
          <label htmlFor="descricao-problema" className="sr-only">Descrição do problema</label>
          <textarea
            id="descricao-problema"
            ref={inputRef}
            value={description}
            disabled={processing}
            aria-describedby="descricao-problema-privacidade"
            onChange={(e) => updateDescription(e.target.value)}}
            required
            minLength={10}
            maxLength={1000}
            rows={3}
            placeholder="Ex.: Meu celular travou, não abre os aplicativos e preciso de ajuda…"
            className="min-h-28 max-h-60 w-full resize-y overflow-y-auto border-0 bg-transparent p-2 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0 supports-[field-sizing:content]:resize-none supports-[field-sizing:content]:[field-sizing:content]"
          />
          <div className="mt-2 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p id="descricao-problema-privacidade" className="text-xs leading-5 text-muted-foreground">
              Não inclua senhas, CPF, cartão ou endereço completo.
            </p>
            <div className="shrink-0">
              <button
                type="submit"
                disabled={processing || catalogLoading || description.trim().length < 10}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground motion-safe:transition-colors hover:bg-primary/90 active:bg-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
              >
                {processing ? <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                {loading ? "Preparando…" : pendingHandoff ? "Organizando atendimento…" : "Preparar atendimento"}
                {!processing && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>
        </form>
      )}

      {draftReady && !description.trim() && !processing && (
        <div className="mt-4" role="group" aria-label="Exemplos de problemas">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Experimente começar assim:</p>
          <div className="flex flex-wrap gap-2">
            {PROBLEM_EXAMPLES.map(example => (
              <button key={example} type="button"
                className="min-h-10 rounded-full border border-border bg-background px-3 py-2 text-left text-xs font-medium text-card-foreground motion-safe:transition-colors hover:border-primary hover:text-primary active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={() => {
                  updateDescription(example);
                  inputRef.current?.focus();
                }}>
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

      {draftReady && <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {loading ? "Analisando o relato…" : pendingHandoff ? (preparing ? "Organizando o dossiê e confirmando a região…" : "Abrindo triagem preparada…") : ""}
      </p>}
      {result && !result.ok && <p role="alert" className="mt-3 text-sm text-destructive">{result.error}</p>}
    </section>
  );
}
