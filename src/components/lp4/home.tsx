import { ArrowUpRight, Search, ShieldCheck } from "lucide-react";
import { Lp4Shell } from "./shell";
import { Lp4SearchConsole, type Lp4ConsoleHelp } from "./search-console";
import { Lp4Discovery, type Lp4Intent } from "./discovery";
import { Lp4Modalities } from "./modalities";
import { Lp4Knowledge } from "./knowledge";
import { useActiveCategories } from "@/hooks/use-active-categories";
import { useActiveServices } from "@/hooks/use-active-services";
import { useCallback, useRef, useState } from "react";
import { Lp4DraftResume } from "./assistance-entry";
import { Lp4RegionalPreview, type RegionalPreviewRequest } from "./regional-preview";

/** R4: one shared catalogue, one search console, contextual editorial discovery. */
export function Lp4Home() {
  const helpRef = useRef<Lp4ConsoleHelp>(null);
  const catalog = useActiveCategories();
  const serviceCatalog = useActiveServices();
  const [intent, setIntent] = useState<Lp4Intent | null>(null);
  const [preview, setPreview] = useState<RegionalPreviewRequest | null>(null);
  const clearPreview = useCallback(() => setPreview(null), []);
  function showPreview(request: RegionalPreviewRequest) {
    // Repeated clicks with the same confirmed selection reuse the same result.
    if (preview && JSON.stringify(preview.filters) === JSON.stringify(request.filters)) {
      document.getElementById("lp4-regional-title")?.focus();
      return;
    }
    setPreview(request);
  }
  const choose = (next: Lp4Intent) => setIntent(next);
  return (
    <Lp4Shell>
      <section className="lp4-hero" aria-labelledby="lp4-title">
        <div className="lp4-container lp4-hero-layout">
          <div className="lp4-hero-copy">
            <p className="lp4-eyebrow"><span aria-hidden="true" /> Tecnologia de perto</p>
            <h1 id="lp4-title">Qual problema você precisa <span>resolver?</span></h1>
            <p className="lp4-lead">Encontre ajuda técnica para o seu equipamento, na sua região, com negociação direta e atendimento de acordo com a sua necessidade.</p>
            <div className="lp4-actions">
              <a href="#lp4-busca" className="lp4-primary"><Search size={19} aria-hidden="true" /> Iniciar busca <ArrowUpRight size={18} aria-hidden="true" /></a>
              <button type="button" className="lp4-secondary" aria-haspopup="dialog" onClick={() => helpRef.current?.open()}>Pedir ajuda da equipe</button>
            </div>
            <Lp4DraftResume />
            <p className="lp4-trust"><ShieldCheck size={17} aria-hidden="true" /> Sem leilão de preços. Contatos protegidos.</p>
          </div>
          <Lp4SearchConsole helpRef={helpRef} catalog={catalog} serviceCatalog={serviceCatalog} intent={intent} onPreview={showPreview} onPreviewReset={clearPreview} />
        </div>
      </section>
      {preview && <Lp4RegionalPreview key={JSON.stringify(preview.filters)} request={preview} categories={catalog.categories} />}
      <Lp4Discovery categories={catalog.categories} loading={catalog.loading} error={catalog.error} onChoose={choose} />
      <Lp4Modalities onChoose={choose} />
      <Lp4Knowledge />
    </Lp4Shell>
  );
}
