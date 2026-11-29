import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CookieNotice } from "@/components/cookie-notice";
import { FreeSearchHelp } from "@/components/free-search-help";
import { Lp4AssistanceGate } from "./assistance-entry";
import { Lp4Navigation } from "./navigation";
import "./theme.css";

/** Only /lp4 owns this frame; existing consent and protected intake remain canonical. */
export function Lp4Shell({ children }: { children: ReactNode }) {
  return (
    <div className="lp4-theme" data-lp4="console-tecnico">
      <a className="lp4-skip" href="#conteudo-principal">Ir para o conteúdo</a>
      <Lp4Navigation />
      <main id="conteudo-principal" tabIndex={-1}>{children}</main>
      <footer className="lp4-footer">
        <div className="lp4-container lp4-footer-inner">
          <div className="lp4-footer-brand"><strong>Encontre um Técnico.</strong><p>Mais clareza para encontrar o atendimento certo.</p><Link to="/">Home oficial</Link></div>
          <nav aria-label="Descobrir serviços"><p>DESCOBRIR</p><Link to="/servicos">Especialidades</Link><Link to="/guias">Guias técnicos</Link><Link to="/cobertura">Cobertura</Link><Link to="/como-funciona">Como funciona</Link></nav>
          <nav aria-label="Participar do portal"><p>PARTICIPAR</p><Link to="/cadastro">Sou técnico</Link><Link to="/entrar">Minha conta</Link></nav>
          <nav aria-label="Termos e privacidade"><p>PORTAL</p><Link to="/termos">Termos</Link><Link to="/privacidade">Privacidade</Link><Link to="/cookies">Cookies</Link></nav>
        </div>
      </footer>
      <CookieNotice />
      <FreeSearchHelp showTrigger={false} wrapIntake={(context, renderFunnel) => <Lp4AssistanceGate key={JSON.stringify(context)} context={context} renderFunnel={renderFunnel} />} />
    </div>
  );
}
