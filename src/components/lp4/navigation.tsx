import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, UserRound, X } from "lucide-react";
import { useRef, useState } from "react";

/** Public destinations are canonical portal routes, never a second catalogue. */
function DiscoverLinks({ onNavigate }: { onNavigate?: () => void }) {
  const events = onNavigate ? { onClick: onNavigate } : {};
  return <>
    <Link to="/tecnicos" search={{ especialidade: "Todas", cidade: "", regiao: "" }} {...events}>Encontrar técnicos</Link>
    <Link to="/servicos" {...events}>Especialidades</Link>
    <Link to="/guias" {...events}>Guias técnicos</Link>
    <a href="#lp4-custos" {...events}>Custos</a>
    <Link to="/cobertura" {...events}>Cobertura</Link>
  </>;
}

/** Local disclosure, not a modal. Escape returns focus; Tab follows document order. */
export function Lp4Navigation() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header className="lp4-header" onKeyDown={(event) => {
      if (event.key !== "Escape" || !open) return;
      event.preventDefault(); setOpen(false); toggle.current?.focus();
    }}>
      <div className="lp4-container lp4-header-inner">
        <Link to="/lp4" className="lp4-logo" aria-label="Encontre um Técnico — início da LP4" onClick={() => setOpen(false)}>
          <img src="/favicon.png" alt="" width={44} height={44} />
          <span className="lp4-wordmark">Encontre um <strong>Técnico<span>.</span></strong><small>Precisou? Encontrou!</small></span>
        </Link>
        <nav className="lp4-nav" aria-label="Navegação principal"><DiscoverLinks /></nav>
        <div className="lp4-header-actions">
          <Link to="/cadastro" className="lp4-join">Sou técnico <ArrowUpRight size={14} aria-hidden="true" /></Link>
          <Link to="/entrar" className="lp4-login" aria-label="Minha conta"><UserRound size={17} aria-hidden="true" /><span>Minha conta</span></Link>
          <button type="button" ref={toggle} className="lp4-menu-toggle" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} aria-controls="lp4-mobile-navigation" onClick={() => setOpen(value => !value)}>
            {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <nav id="lp4-mobile-navigation" className="lp4-mobile-navigation" aria-label="Navegação mobile" hidden={!open}>
        <div className="lp4-container lp4-mobile-links">
          <DiscoverLinks onNavigate={() => setOpen(false)} />
          <Link to="/como-funciona" onClick={() => setOpen(false)}>Como funciona</Link>
          <Link to="/cadastro" onClick={() => setOpen(false)}>Sou técnico <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </nav>
    </header>
  );
}
