import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Laptop, MonitorCog, Truck } from "lucide-react";
import type { Lp4Intent } from "./discovery";

const MODES = [
  { code: "onsite", icon: MonitorCog, title: "No seu endereço", description: "Instalações, manutenção e diagnóstico presencial no local do cliente." },
  { code: "pickup_delivery", icon: Truck, title: "Coleta, reparo e entrega", description: "Equipamento retirado pelo profissional para avaliação e reparo em bancada, com entrega combinada." },
  { code: "remote", icon: Laptop, title: "Suporte remoto", description: "Orientação e configuração à distância, quando tecnicamente viáveis e houver conexão adequada." },
] as const;

export function Lp4Modalities({ onChoose }: { onChoose: (intent: Lp4Intent) => void }) {
  return <section className="lp4-container lp4-modalities" aria-labelledby="lp4-modalities-title">
    <div className="lp4-section-heading"><div><p className="lp4-kicker"><span aria-hidden="true">03 / </span>Formas de atendimento</p><h2 id="lp4-modalities-title">A solução vai até você.</h2></div><p>O filtro é opcional e considera somente modalidades declaradas. Disponibilidade e logística devem ser confirmadas com o profissional.</p></div>
    <div className="lp4-mode-grid">
      {MODES.map(({code,icon: Icon,title,description},index) => <article key={code} className="lp4-mode">
        <span className="lp4-mode-top"><Icon size={26} aria-hidden="true" /><span>0{index+1}</span></span>
        <h3>{title}</h3><p>{description}</p>
        <button type="button" className="lp4-mode-action" aria-label={`Selecionar modalidade: ${title}`} onClick={() => onChoose({kind:"modality",modality:code})}>Usar este filtro <ArrowRight size={16} aria-hidden="true" /></button>
      </article>)}
    </div>
    <p className="lp4-modality-note">Reparo em bancada exige logística combinada; não encaminhamos clientes ao endereço do técnico como padrão. Outras modalidades declaradas estão disponíveis no console.</p>
    <Link to="/como-funciona" className="lp4-inline-link">Entenda como funciona o atendimento <ArrowUpRight size={17} aria-hidden="true" /></Link>
  </section>;
}
