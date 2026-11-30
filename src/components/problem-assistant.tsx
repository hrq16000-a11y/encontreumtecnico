import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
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

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setResult({ ok: false, error: "Descreva o problema com pelo menos 10 caracteres." });
      return;
    }
    if (loading || catalogLoading) return;
    trackDiscoveryEvent("triage_started");
    setLoading(true);
    setPendingHandoff(false);
    setResult(null);
    try {
      const r = expandedLocalTriage(description, categories) ?? await triage({ data: { description } });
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
      <h2 className="mt-2 text-lg font-bold text-card-foreground">Conte o que está acontecendo</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Explique com suas palavras. Vamos organizar sua necessidade e preparar o atendimento.
      </p>
      {!draftReady ? (
        <p role="status" aria-live="polite" aria-busy="true" className="mt-4 rounded-md bg-muted p-4 text-sm text-muted-foreground">
          Recuperando sua descrição…
        </p>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 rounded-2xl border border-input bg-background p-3 shadow-inner">
          <label htmlFor="descricao-problema" className="sr-only">Descrição do problema</label>
          <textarea
            id="descricao-problema"
            value={description}
            disabled={loading}
            onChange={(e) => {
              setResult(null);
              setPendingHandoff(false);
              saveUiTextDraft("problem", { description: e.target.value });
              setDescription(e.target.value);
            }}
            required
            minLength={10}
            maxLength={1000}
            rows={3}
            placeholder="Ex.: Meu celular travou, não abre os aplicativos e preciso de ajuda…"
            className="min-h-28 w-full resize-y border-0 bg-transparent p-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-0"
          />
          <div className="mt-2 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-muted-foreground">
              Não inclua senhas, CPF, cartão ou endereço completo.
            </p>
            <button
              type="submit"
              disabled={loading || catalogLoading || description.trim().length < 10}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {loading ? "Preparando…" : pendingHandoff ? "Organizando atendimento…" : "Preparar atendimento"}
              {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </form>
      )}

      {draftReady && <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {loading ? "Analisando o relato…" : pendingHandoff ? (preparing ? "Organizando o dossiê e confirmando a região…" : "Abrindo triagem preparada…") : ""}
      </p>}
      {result && !result.ok && <p role="alert" className="mt-3 text-sm text-destructive">{result.error}</p>}
    </section>
  );
}
