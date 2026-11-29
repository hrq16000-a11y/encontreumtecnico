import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes } from "react";
import { Lp4Knowledge, lp4GuideFor } from "./knowledge";
import { FAQ } from "@/lib/faq";
import { getEnrichedServiceCategory, ENRICHED_CATEGORY_PATHS } from "@/lib/service-catalog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({to, params, ...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {to: string; params?: {categoria: string}}) =>
    <a href={params ? to.replace("$categoria", params.categoria) : to} {...props} />,
}));

afterEach(cleanup);

describe("LP4 contextual editorial digest", () => {
  it("uses existing canonical service guides, including the original title, without fabricated availability", () => {
    render(<Lp4Knowledge/>);
    const section = screen.getByRole("region", {name: "Antes de contratar, entenda."});
    for (const slug of ["computadores", "redes", "cftv", "impressoras"]) {
      const entry = getEnrichedServiceCategory(slug)!;
      const link = within(section).getByRole("link", {name: new RegExp(entry.guide.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))});
      expect(link).toHaveAttribute("href", "/servicos/" + slug);
      expect(ENRICHED_CATEGORY_PATHS).toContain("/servicos/" + slug);
    }
    expect(within(section).getByRole("link",{name:"Todos os guias"})).toHaveAttribute("href","/guias");
    expect(within(section).getByRole("link",{name:"cobertura por município"})).toHaveAttribute("href","/cobertura");
    expect(within(section).getByText(/não diagnóstico ou disponibilidade/)).toBeInTheDocument();
  });
  it("reuses existing editorial source or returns null for thin/unknown categories", () => {
    for (const slug of ["computadores", "redes", "software", "automacao", "comunicacoes"]) {
      expect(lp4GuideFor(slug)).toEqual(getEnrichedServiceCategory(slug));
    }
    expect(lp4GuideFor("eletrica")).toBeNull();
    expect(lp4GuideFor("inventada")).toBeNull();
  });
  it("separates service budget and inactive convenience policy; no invented repair price or checkout CTA", () => {
    render(<Lp4Knowledge/>);
    const budget = screen.getByRole("article",{name:"O que compõe o preço?"});
    expect(within(budget).getByText(/não há faixas de reparo verificadas/)).toBeInTheDocument();
    for (const name of ["Serviço técnico", "Deslocamento e logística", "Peças e materiais"]) expect(within(budget).getByText(name,{exact:true})).toBeInTheDocument();
    expect(within(budget).getByText(/cobrança e a liberação automática estão pausadas/)).toBeInTheDocument();
    const answer = FAQ.find(x=>x.q==="Qual é o valor de acesso ao contato?")!.a;
    expect(within(budget).getByText(answer)).toBeInTheDocument();
    expect(within(budget).getByText(answer).closest("details")).not.toHaveAttribute("open");
    expect(within(budget).getByRole("link",{name:/Entenda as condições/})).toHaveAttribute("href","/como-funciona");
    expect(within(budget).queryByRole("button",{name:/Comprar|Pagar/i})).toBeNull();
  });
  it("shows only canonical FAQ text in native disclosures and links to the full FAQ", () => {
    render(<Lp4Knowledge/>);
    const section = screen.getByRole("region",{name:"Antes de começar"});
    const summaries = section.querySelectorAll("summary");
    expect(summaries.length).toBe(4);
    for (const summary of summaries) {
      const entry = FAQ.find(item=>item.q===summary.textContent);
      expect(entry).toBeDefined();
      expect(summary.parentElement?.textContent).toContain(entry!.a);
      expect(summary.parentElement).not.toHaveAttribute("open");
    }
    expect(within(section).getByRole("link",{name:/Todas as perguntas frequentes/})).toHaveAttribute("href","/faq");
  });
});
