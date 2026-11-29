import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpenText, Laptop, MapPin, MonitorCog, Search, ShieldCheck, Truck, Wrench } from "lucide-react";
import { openFreeHelp } from "@/lib/free-search-help";
import { Lp4Shell } from "./shell";

/** R2: navigation and visual hierarchy only. R3 will replace the entry panel with the real search console. */
export function Lp4Home() {
  return (
    <Lp4Shell>
      <section className="lp4-hero" aria-labelledby="lp4-title">
        <div className="lp4-container lp4-hero-layout">
          <div className="lp4-hero-copy">
            <p className="lp4-eyebrow"><span aria-hidden="true" /> Tecnologia de perto</p>
            <h1 id="lp4-title">Qual problema você precisa <span>resolver?</span></h1>
            <p className="lp4-lead">Encontre ajuda técnica para o seu equipamento, na sua região, com negociação direta e atendimento de acordo com a sua necessidade.</p>
            <div className="lp4-actions">
              <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: "" }} className="lp4-primary"><Search size={19} aria-hidden="true" /> Encontrar técnicos <ArrowUpRight size={18} aria-hidden="true" /></Link>
              <button type="button" className="lp4-secondary" aria-haspopup="dialog" onClick={() => openFreeHelp({ draftScope: "portal-lp4-geral", placement: "lp4-hero" })}>Não sei qual técnico preciso</button>
            </div>
            <p className="lp4-trust"><ShieldCheck size={17} aria-hidden="true" /> Sem leilão de preços. Contatos protegidos.</p>
          </div>
          <div className="lp4-console" aria-labelledby="lp4-console-title">
            <div className="lp4-console-heading"><span>CONSOLE DE DESCOBERTA</span><span className="lp4-console-index" aria-hidden="true">01 / EUT</span></div>
            <h2 id="lp4-console-title" className="lp4-console-title">Comece pelo que você sabe.</h2>
            <p className="lp4-console-intro">Escolha um caminho para explorar o portal.</p>
            <Link to="/servicos" className="lp4-entry"><span className="lp4-entry-icon"><Wrench size={21} aria-hidden="true" /></span><span><strong>Conheço o serviço</strong><small>Encontre a especialidade adequada.</small></span><ArrowUpRight size={19} aria-hidden="true" /></Link>
            <Link to="/guias" className="lp4-entry"><span className="lp4-entry-icon"><BookOpenText size={21} aria-hidden="true" /></span><span><strong>Quero entender o problema</strong><small>Explore guias e orientações técnicas.</small></span><ArrowUpRight size={19} aria-hidden="true" /></Link>
            <Link to="/cobertura" className="lp4-entry"><span className="lp4-entry-icon"><MapPin size={21} aria-hidden="true" /></span><span><strong>Estou buscando na minha região</strong><small>Consulte a cobertura do portal.</small></span><ArrowUpRight size={19} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      <section className="lp4-container lp4-modalities" aria-labelledby="lp4-modalities-title">
        <div className="lp4-section-heading"><div><p className="lp4-kicker">Formas de atendimento</p><h2 id="lp4-modalities-title">A solução vai até você.</h2></div><p>O tipo de atendimento depende da necessidade, da cobertura e da disponibilidade real do profissional.</p></div>
        <div className="lp4-mode-grid">
          <article className="lp4-mode"><span className="lp4-mode-top"><MonitorCog size={26} aria-hidden="true" /><span>01</span></span><h3>No seu endereço</h3><p>Instalações, manutenção e diagnóstico presencial no local do cliente.</p></article>
          <article className="lp4-mode"><span className="lp4-mode-top"><Truck size={26} aria-hidden="true" /><span>02</span></span><h3>Coleta, reparo e entrega</h3><p>Equipamento retirado pelo profissional para avaliação e reparo em bancada, com entrega combinada.</p></article>
          <article className="lp4-mode"><span className="lp4-mode-top"><Laptop size={26} aria-hidden="true" /><span>03</span></span><h3>Suporte remoto</h3><p>Orientação e configuração à distância, quando tecnicamente viáveis.</p></article>
        </div>
        <Link to="/como-funciona" className="lp4-inline-link">Entenda como funciona o atendimento <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </section>
    </Lp4Shell>
  );
}
