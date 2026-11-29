import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes } from "react";
import { Lp4Discovery, LP4_PROBLEMS, discoveryCategories } from "./discovery";
import { Lp4Modalities } from "./modalities";
import { getEnrichedServiceCategory } from "@/lib/service-catalog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({to, params, ...props}: AnchorHTMLAttributes<HTMLAnchorElement> & {to:string; params?:{categoria:string}}) => <a href={params ? to.replace("$categoria",params.categoria) : to} {...props} />,
}));
afterEach(cleanup);
const categories = ["software","computadores","nova-especialidade","cftv","redes","impressoras","climatizacao"].map(slug => ({slug,label:slug,description:""}));
describe("LP4 contextual discovery", () => {
  it("prioritizes selected real active categories without hiding new catalogue categories", () => {
    const onChoose = vi.fn();
    expect(discoveryCategories(categories).map(item => item.slug)).toEqual(["cftv","computadores","redes","impressoras","software","nova-especialidade","climatizacao"]);
    render(<Lp4Discovery categories={categories} loading={false} error={false} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole("button",{name:/nova-especialidade/}));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith({kind:"category",category:"nova-especialidade"});
  });
  it("only presents editorial examples for active categories, with real canonical links", () => {
    const onChoose = vi.fn();
    render(<Lp4Discovery categories={categories.filter(item=>item.slug==="computadores")} loading={false} error={false} onChoose={onChoose} />);
    expect(screen.queryByRole("button",{name:/Câmera sem imagem/})).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Guia e serviços da categoria"})).toHaveAttribute("href","/servicos/computadores");
    fireEvent.click(screen.getByRole("button",{name:/Notebook não liga/}));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith({kind:"symptom",category:"computadores",problem:"Meu notebook não liga."});
    for (const item of LP4_PROBLEMS) expect(getEnrichedServiceCategory(item.category)).toBeTruthy();
  });
  it("distinguishes loading, error and empty without offering unverified examples", () => {
    const onChoose = vi.fn();
    const {rerender} = render(<Lp4Discovery categories={[]} loading error={false} onChoose={onChoose} />);
    expect(screen.getByText(/Carregando especialidades/)).toBeInTheDocument();
    rerender(<Lp4Discovery categories={categories} loading={false} error onChoose={onChoose} />);
    expect(screen.getByText(/Catálogo temporariamente indisponível/)).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:/Notebook não liga/})).not.toBeInTheDocument();
    rerender(<Lp4Discovery categories={[]} loading={false} error={false} onChoose={onChoose} />);
    expect(screen.getByText(/Nenhuma especialidade ativa/)).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Catálogo completo"})).toHaveAttribute("href","/servicos");
    expect(onChoose).not.toHaveBeenCalled();
  });
  it("uses only explicit editorial modality selections with canonical declared codes", () => {
    const onChoose = vi.fn();
    render(<Lp4Modalities onChoose={onChoose} />);
    expect(onChoose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Selecionar modalidade: No seu endereço"}));
    fireEvent.click(screen.getByRole("button",{name:"Selecionar modalidade: Coleta, reparo e entrega"}));
    fireEvent.click(screen.getByRole("button",{name:"Selecionar modalidade: Suporte remoto"}));
    expect(onChoose.mock.calls.map(call=>call[0])).toEqual([{kind:"modality",modality:"onsite"},{kind:"modality",modality:"pickup_delivery"},{kind:"modality",modality:"remote"}]);
  });
});
