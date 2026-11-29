import { trackDiscoveryEvent } from "@/lib/discovery-analytics";
import { useEffect, useState } from "react";
import { readUiTextDraft, saveUiTextDraft } from "@/lib/unsent-ui-draft";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { triageProblem, type TriageResult } from "../lib/problem-triage.functions";
import { saveTriageDraft } from "../lib/triage-draft";
import { openFreeHelp, guideDraftScope } from "@/lib/free-search-help";

function modalityGuidance(category: string, description: string): string {
  const problem = description.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (category === "computadores" && /nao liga|nao da sinal|sem energia/.test(problem)) {
    return "Coleta do equipamento no endereço do cliente, reparo em bancada e entrega.";
  }
  switch (category) {
    case "cftv":
    case "eletrica":
    case "climatizacao":
    case "automacao":
      return "Presencial no endereço do cliente.";
    case "software":
    case "design-grafico":
      return "Suporte remoto, quando viável, ou presencial no endereço do cliente.";
    case "computadores":
    case "impressoras":
      return "Presencial no endereço do cliente ou coleta e entrega, conforme o problema.";
    default:
      return "Presencial no endereço do cliente, suporte remoto ou coleta e entrega, conforme avaliação.";
  }
}

export function ProblemAssistant() {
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

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setResult({ ok: false, error: "Descreva o problema com pelo menos 10 caracteres." });
      return;
    }
    if (loading) return;
    trackDiscoveryEvent("triage_started");
    setLoading(true);
    setResult(null);
    try {
      const r = await triage({ data: { description } });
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
    if (!result?.ok) return;
    trackDiscoveryEvent("specialty_confirmed");
    trackDiscoveryEvent("search_started");
    saveTriageDraft({ description, category: result.category, city: result.city, region: result.region });
    navigate({
      to: "/tecnicos",
      search: { especialidade: result.category, cidade: result.city, regiao: result.region },
    });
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
          disabled={loading}
          className="h-10 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {loading ? "Analisando…" : "Sugerir categoria"}
        </button>
      </form>
      )}

      {result && !result.ok && <p role="alert" className="mt-4 text-sm text-destructive">{result.error}</p>}
      {result?.ok && (
        <div className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="text-foreground">
            Categoria sugerida: <strong>{result.category}</strong>
          </p>
          <p className="mt-1 text-muted-foreground">{result.reason}</p>
          <p className="mt-2 text-foreground"><strong>Modalidade sugerida:</strong> {modalityGuidance(result.category, description)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Não oferecemos visita do cliente ao endereço do técnico como padrão. Confirme a modalidade, cobertura e disponibilidade com o profissional.</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {result.city && <li className="rounded-full bg-muted px-3 py-1 text-xs">Cidade: {result.city}</li>}
            {result.region && <li className="rounded-full bg-muted px-3 py-1 text-xs">Região: {result.region}</li>}
            {result.keywords.map((k) => (
              <li key={k} className="rounded-full bg-muted px-3 py-1 text-xs">{k}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={applyFilters}
            className="mt-3 h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Buscar técnicos com esses filtros
          </button>
          <button type="button" className="mt-2 ml-2 min-h-11 rounded-md border border-primary px-3 text-sm font-medium text-primary" onClick={() => {
            const scope = guideDraftScope(result.category);
            openFreeHelp({
              mode: "managed",
              initialProblem: description,
              city: result.city,
              ...(result.category !== "Todas" ? { service: result.category } : {}),
              ...(scope ? { draftScope: scope } : {}),
              placement: "problem-triage",
            });
          }}>
            Solicitar ajuda com este problema
          </button>
        </div>
      )}
    </div>
  );
}
