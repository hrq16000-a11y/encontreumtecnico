// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const from = vi.hoisted(() => vi.fn());
const insert = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
import { EutAdminManager } from "./eut-admin-manager";
import { TECHNICAL_EXPANSION } from "@/lib/technical-expansion";

const tv = TECHNICAL_EXPANSION[0]!;
const currentCategories = [{slug:tv.slug,label:tv.label,description:"",active:true,display_order:110}, {slug:"impressoras",label:"Impressoras",description:"",active:true,display_order:10}];
const wrongService={slug:tv.services[0]!.slug,label:tv.services[0]!.label,description:"",active:true,category_slug:"impressoras",display_order:10};
const success = (data: unknown[]) => ({ data, count:data.length, error:null });
let serviceResult: ReturnType<typeof success>;
beforeEach(() => {
  serviceResult=success([wrongService]);
  from.mockReset(); insert.mockReset();
  from.mockImplementation((table:string) => ({
    select: () => ({
      order: () => Promise.resolve(table==="eut_service_categories" ? success(currentCategories) : serviceResult),
      eq: () => ({eq: () => ({order: () => ({range: () => Promise.resolve(success([]))})})}),
    }),
    insert,
  }));
});
afterEach(cleanup);

describe("Catálogo E2 no painel administrativo", () => {
  it("mostra conflito real e mantém o formulário existente para novos registros", async () => {
    render(<EutAdminManager />);
    expect(await screen.findByText(/1 de 5 novas famílias ativas · 0 de 26 serviços ativos.*1 conflito/)).toBeTruthy();
    expect(await screen.findByText("Conflito: vinculado a impressoras")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Localizar serviço existente"}));
    expect(screen.getByLabelText("Localizar categoria ou serviço")).toHaveValue(wrongService.slug);
    const family=screen.getByRole("heading",{name:tv.label}).closest("section")!;
    fireEvent.click(within(family).getAllByRole("button",{name:"Preparar serviço"})[0]!);
    expect(screen.getByLabelText("Categoria do novo serviço")).toHaveValue(tv.slug);
    expect(screen.getByLabelText("Nome do novo serviço")).toHaveValue(tv.services[1]!.label);
    expect(insert).not.toHaveBeenCalled();
  });
  it("bloqueia criação e não mostra progresso fictício até releitura de uma resposta truncada", async () => {
    serviceResult={...success([]),count:1};
    render(<EutAdminManager />);
    expect(await screen.findByText(/Não foi possível confirmar o catálogo completo/)).toBeTruthy();
    expect(screen.getByRole("button",{name:"Criar categoria"})).toBeDisabled();
    expect(screen.getByRole("button",{name:"Criar serviço"})).toBeDisabled();
    expect(screen.queryByText(/de 26 serviços ativos/)).toBeNull();
    serviceResult=success([wrongService]);
    fireEvent.click(screen.getByRole("button",{name:"Recarregar catálogo"}));
    expect(await screen.findByText(/1 de 5 novas famílias ativas/)).toBeTruthy();
    expect(screen.getByRole("button",{name:"Criar categoria"})).toBeEnabled();
    expect(insert).not.toHaveBeenCalled();
  });
});
