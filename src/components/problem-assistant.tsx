import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { useEffect, useState } from "react";
import { readUiTextDraft, saveUiTextDraft } from "@/lib/unsent-ui-draft";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { triageProblem, type TriageResult } from "../lib/problem-triage.functions";
import { saveTriageDraft } from "../lib/triage-draft";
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
  const navigate = useNavigate();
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

  const candidate: TriageHomeArea = result?.ok ? triageAreaCandidate(result, description, homeArea) : { city: "", uf: "" };
  const resolveCity = Boolean(candidate.city && !candidate.uf);
  const { items: nationalMunicipalities, loading: resolvingCity } = useNationalMunicipalities(resolveCity);
  const resolved = resolveCity ? exactMunicipality(nationalMunicipalities, candidate.city) : null;
  const area: TriageHomeArea = resolved ? { city: resolved.name, uf: resolved.uf, source: "manual" } : candidate;
  const { cities, loading: citiesLoading } = useMunicipalities(area.uf);
  const handoff = result?.ok ? buildTriageHandoff(result, description, area, categories, services, cities) : null;
  const preparing = catalogLoading || citiesLoading || resolvingCity;
  const confirmSuggestion = () => { if (handoff?.label) trackDiscoveryEvent("specialty_confirmed"); };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setResult({ ok: false, error: "Descreva o problema com pelo menos 10 caracteres." });
      return;
    }
    if (loading || catalogLoading) return;
    trackDiscoveryEvent("triage_started");
    setLoading(true);
    setResult(null);
    try {
      const r = expandedLocalTriage(description, categories) ?? await triage({ data: { description } });
      setResult(r);
      if (r.ok) {
        trackDiscoveryEvent("triage_completed");
        trackDiscoveryEvent("specialty_suggested");
      }
    } catch {
      setResult({ ok: false, error: "Não foi possível analisar o problema agora. Tente novamente." });
    } finally {
      setLoading(false);
    }
  }

  function applyFilters() {
    if (!result?.ok || !handoff || preparing) return;
    confirmSuggestion();
    trackDiscoveryEvent("search_started");
    saveTriageDraft({
      description, category: handoff.search.especialidade,
      city: handoff.municipality?.name ?? handoff.context.city ?? "", region: result.region,
      directory: handoff.search,
    });
    navigate({ to: "/tecnicos", search: handoff.search });
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <h2 className="text-lg font-semibold text-card-foreground">Descreva seu problema</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Conte o que está acontecendo e sugerimos a categoria de serviço e os filtros de busca.
      </p>
      {!draftReady ? (
        <p role="status" aria-live="polite" aria-busy="true" className="mt-4 rounded-md bg-muted p-4 text-sm text-muted-foreground">
          Recuperando a descrição do problema…
        </p>
      ) : (
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <label htmlFor="descricao-problema" className="sr-only">Descrição do problema</label>
        <textarea
          id="descricao-problema"
          value={description}
          disabled={loading}
          onChange={(e) => { setResult(null); saveUiTextDraft("problem", { description: e.target.value }); setDescription(e.target.value); }}
          maxLength={1000}
          rows={4}
          placeholder="Ex.: Meu notebook não liga desde ontem, moro em Campinas, no Cambuí."
          className="w-full rounded-md border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={loading || catalogLoading}
          className="h-10 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {loading ? "Analisando…" : "Sugerir categoria"}
        </button>
      </form>
      )}

      {draftReady && <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{loading ? "Analisando problema…" : result?.ok && handoff ? (preparing ? "Conferindo catálogo…" : handoff.label ? "Especialidade sugerida: " + handoff.label : "Escolha uma especialidade ou peça orientação.") : ""}</p>}
      {result && !result.ok && <p role="alert" className="mt-4 text-sm text-destructive">{result.error}</p>}
      {result?.ok && handoff && (
        <div className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="text-foreground">
            Serviço ou especialidade sugerida: <strong>{preparing ? "Conferindo catálogo…" : handoff.label || "Escolha uma especialidade"}</strong>
          </p>
          <p className="mt-1 text-muted-foreground">{handoff.label ? result.reason : "Não identificamos uma especialidade ativa com segurança. Você pode escolher no diretório ou pedir orientação."}</p>
          <p className="mt-2 text-foreground"><strong>Orientação inicial de modalidade:</strong> {suggestServiceModality(result.category, description)}</p>
          <p className="mt-1 text-xs text-muted-foreground">A orientação não é diagnóstico nem oferta confirmada. Não oferecemos visita do cliente ao endereço do técnico como padrão. Confirme modalidade, cobertura e disponibilidade com o profissional.</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {area.city && <li className="rounded-full bg-muted px-3 py-1 text-xs">{area.source === "ip" ? "Região aproximada" : area.source === "gps" ? "Região sugerida" : "Cidade"}: {handoff.municipality?.name ?? area.city}{area.uf ? "/" + area.uf : ""}</li>}
            {result.region && <li className="rounded-full bg-muted px-3 py-1 text-xs">Região: {result.region}</li>}
            {result.keywords.map((k) => (
              <li key={k} className="rounded-full bg-muted px-3 py-1 text-xs">{k}</li>
            ))}
          </ul>
          {area.city && !handoff.municipality && !preparing && <p className="mt-2 text-xs text-muted-foreground">Confirme o município e a UF. A busca abrirá o diretório nacional, sem presumir sua região.</p>}
          <button
            type="button"
            disabled={preparing}
            onClick={applyFilters}
            className="mt-3 min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {handoff.label ? "Buscar técnicos com esses filtros" : "Consultar todas as especialidades"}
          </button>
          <button type="button" disabled={preparing} className="mt-2 ml-2 min-h-11 rounded-md border border-primary px-3 text-sm font-medium text-primary disabled:opacity-50" onClick={() => {
            confirmSuggestion();
            openFreeHelp(handoff.context);
          }}>
            Solicitar ajuda com este problema
          </button>
        </div>
      )}
    </div>
  );
}
