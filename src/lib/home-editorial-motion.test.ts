import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FAQ } from "./faq";

const read = (path: string) => readFileSync(path, "utf8");
const rich = read("src/components/home-rich.tsx");
const home = read("src/routes/index.tsx");
const footer = read("src/components/site-footer.tsx");
const institutional = read("src/components/home-sections.tsx");
const styles = read("src/styles.css");

describe("Home editorial P1 — FAQ, jornadas, institucional e rodapé", () => {
  it("usa FAQ interativo nativo sem perder conteúdo, link e SEO", () => {
    expect(rich).toContain('aria-labelledby="home-faq-title"');
    expect(rich).toContain("FAQ.slice(0, 4).map");
    expect(rich).toContain("<details");
    expect(rich).toContain("<summary");
    expect(rich).toContain("{item.q}");
    expect(rich).toContain("{item.a}");
    expect(rich).toContain('to="/faq"');
    expect(rich).toContain("group-open:rotate-180");
    expect(rich).toContain("motion-reduce:transition-none");
    expect(FAQ.length).toBeGreaterThanOrEqual(4);
    for (const item of FAQ.slice(0, 4)) {
      expect(item.q.length).toBeGreaterThan(8);
      expect(item.a.length).toBeGreaterThan(18);
    }
  });

  it("prioriza a jornada do cliente e preserva os pontos de entrada reais de conta", () => {
    expect(home.match(/to="\/cadastro"/g)).toHaveLength(1);
    expect(home).toContain("Cadastre-se gratuitamente");
    expect(footer).toContain('to="/entrar"');
    expect(footer).toContain('to="/area-cliente"');
    expect(footer).toContain('to="/area-tecnico"');
    expect(home).not.toContain('aria-labelledby="home-journeys-title"');
    expect(home).toContain("src={heroImg}");
    expect(home).toContain("src={techImg}");
    expect(home).toContain('openFreeHelp(portalHelpContext("home"))');
    expect(home).toContain("<DialogTrigger");
    expect(home).toContain("FAQ.slice(0, 4).map");
    expect(home).toContain('to="/faq"');
  });

  it("preserva a escolha local/nacional sem redirecionamento ou custos inventados", () => {
    const a = institutional.indexOf("export function CanaisDeAtendimento");
    const b = institutional.indexOf("export function FindOneSection", a);
    const section = institutional.slice(a, b);
    expect(section).toContain('href="https://precisodeumtecnico.com/"');
    expect(section).toContain('target="_blank"');
    expect(section).toContain('rel="noopener noreferrer"');
    expect(section).toContain('to="/tecnicos"');
    expect(section).toContain("bg-gradient-to-br from-brand-navy");
    expect(section).toContain("group-hover:translate-x-1");
    expect(section).toContain("motion-reduce:transform-none");
  });

  it("mantém navegação legal, cookies e funil de contato no rodapé renovado", () => {
    for (const route of [
      "/politicas", "/termos", "/privacidade", "/cookies",
      "/pagamentos-e-reembolsos", "/direitos-dos-titulares",
    ]) expect(footer).toContain(route);
    expect(footer).toContain('to="/contato"');
    expect(footer).toContain("Central de ajuda");
    expect(footer).toContain('to="/area-cliente"');
    expect(footer).toContain('to="/area-tecnico"');
    expect(footer).toContain("eut-open-cookie-preferences");
    expect(footer).toContain("bg-gradient-to-br from-brand-navy");
    expect(footer).toContain("motion-reduce:transform-none");
    expect(footer).not.toMatch(/href=["'](?:tel:|mailto:|https?:\/\/wa\.me)/i);
  });

  it("limita o motion vivo à Home e preserva a superfície de toque/teclado", () => {
    expect(home.match(/data-eut-home-motion="action"/g)).toHaveLength(2);
    expect(home.match(/data-eut-home-motion="card"/g)).toHaveLength(2);
    expect(home.match(/eut-home-scroll-mark/g)).toHaveLength(3);
    expect(home).toContain('aria-hidden="true" className="eut-home-scroll-mark');
    expect(styles).toContain('@media (prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)');
    expect(styles).toContain('[data-eut-home-motion="action"]:active:not(:focus-visible) [data-eut-home-motion-content]');
    expect(styles).toContain('transition: transform 150ms cubic-bezier(.2,.7,.2,1)');
    expect(styles).toContain('@supports (animation-timeline: view())');
    for (const path of ["src/routes/lp2/index.tsx", "src/routes/lp2/route.tsx", "src/routes/lp3.tsx", "src/routes/lp4.tsx"]) {
      expect(read(path)).not.toContain("data-eut-home-motion");
      expect(read(path)).not.toContain("eut-home-scroll-mark");
    }
  });

  it("respeita preferências de movimento e preserva contraste da paleta P0", () => {
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");
    expect(styles).toContain(".eut-card-lift, .eut-menu-enter");
    expect(styles).toContain("--background: oklch(0.935 0.016 247)");
    expect(styles).toContain("/* site-import tokens: end */");
  });
});
