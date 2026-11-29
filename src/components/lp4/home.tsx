import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Laptop, MonitorCog, Search, ShieldCheck, Truck } from "lucide-react";
import { openFreeHelp } from "@/lib/free-search-help";
import { Lp4Shell } from "./shell";

/** R1: usable entry points, not a mock search, AI result or synthetic directory. */
export function Lp4Home() {
  return (
    <Lp4Shell>
      <section className="lp4-hero" aria-labelledby="lp4-title">
        <div className="lp4-container lp4-hero-layout">
          <div>
            <p className="lp4-eyebrow"><span aria-hidden="true" /> Tecnologia de perto</p>
            <h1 id="lp4-title">Qual problema você precisa <span>resolver?</span></h1>
            <p className="lp4-lead">O profissional certo para o seu equipamento. Encontre ajuda na sua região e combine o atendimento diretamente com o técnico.</p>
            <div className="lp4-actions">
              <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: "" }} className="lp4-primary"><Search size={19} aria-hidden="true" /> Encontrar técnicos <ArrowUpRight size={18} aria-hidden="true" /></Link>
              <button type="button" className="lp4-secondary" aria-haspopup="dialog" onClick={() => openFreeHelp({ draftScope: "portal-lp4-geral", placement: "lp4-hero" })}>Não sei qual técnico preciso</button>
            </div>
            <p className="lp4-trust"><ShieldCheck size={17} aria-hidden="true" /> Sem leilão de preços. Contatos protegidos.</p>
          </div>
          <div className="lp4-console" aria-label="Escolha como começar">
            <div className="lp4-console-heading"><span>GUIA DE ATENDIMENTO</span><span aria-hidden="true">01 / EUT</span></div>
            <p className="lp4-console-title">Três formas de resolver.</p>
            <div className="lp4-mode"><MonitorCog aria-hidden="true" /><div><h2>No seu endereço</h2><p>Instalações, manutenção e diagnóstico no local do cliente.</p></div></div>
            <div className="lp4-mode"><Truck aria-hidden="true" /><div><h2>Coleta e entrega</h2><p>Equipamentos retirados pelo profissional para reparo em bancada.</p></div></div>
            <div className="lp4-mode"><Laptop aria-hidden="true" /><div><h2>Suporte remoto</h2><p>Orientação e configuração, quando tecnicamente viáveis.</p></div></div>
            <p className="lp4-small">Modalidades sujeitas à necessidade, cobertura e disponibilidade do profissional.</p>
          </div>
        </div>
      </section>
      <section className="lp4-container lp4-discovery" aria-labelledby="lp4-discovery-title">
        <div><p className="lp4-kicker">Descoberta</p><h2 id="lp4-discovery-title">Comece pelo que você precisa.</h2><p>Explore as especialidades e os guias do portal antes de decidir como contratar.</p></div>
        <div className="lp4-discovery-links">
          <Link to="/servicos">Explorar serviços <ArrowUpRight size={20} aria-hidden="true" /></Link>
          <Link to="/guias">Consultar guias técnicos <ArrowUpRight size={20} aria-hidden="true" /></Link>
          <Link to="/como-funciona">Entender como funciona <ArrowUpRight size={20} aria-hidden="true" /></Link>
        </div>
      </section>
    </Lp4Shell>
  );
}
