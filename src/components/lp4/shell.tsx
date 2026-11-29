import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import logo from "@/assets/logo-marinho.png";
import { CookieNotice } from "@/components/cookie-notice";
import { FreeSearchHelp } from "@/components/free-search-help";
import "./theme.css";

/** Only /lp4 owns this frame; existing consent and protected intake remain canonical. */
export function Lp4Shell({ children }: { children: ReactNode }) {
  return (
    <div className="lp4-theme" data-lp4="console-tecnico">
      <a className="lp4-skip" href="#conteudo-principal">Ir para o conteúdo</a>
      <header className="lp4-header">
        <div className="lp4-container lp4-header-inner">
          <Link to="/lp4" className="lp4-logo" aria-label="Encontre um Técnico — início da LP4">
            <img src={logo} alt="Encontre um Técnico" width={324} height={60} />
          </Link>
          <nav className="lp4-nav" aria-label="Navegação principal">
            <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: "" }}>Técnicos</Link>
            <Link to="/servicos">Especialidades</Link>
            <Link to="/guias">Guias</Link>
            <Link to="/como-funciona">Como funciona</Link>
          </nav>
          <Link to="/entrar" className="lp4-login">Entrar</Link>
        </div>
      </header>
      <main id="conteudo-principal" tabIndex={-1}>{children}</main>
      <footer className="lp4-footer">
        <div className="lp4-container lp4-footer-inner">
          <div><strong>Encontre um Técnico</strong><p>Precisou? Encontrou!</p></div>
          <nav aria-label="Navegação de rodapé">
            <Link to="/cobertura">Cobertura</Link>
            <Link to="/cadastro">Sou técnico</Link>
            <Link to="/termos">Termos</Link>
            <Link to="/privacidade">Privacidade</Link>
            <Link to="/cookies">Cookies</Link>
            <Link to="/">Home oficial</Link>
          </nav>
        </div>
      </footer>
      <CookieNotice />
      <FreeSearchHelp showTrigger={false} />
    </div>
  );
}
