import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TechnicianServiceModalityEditor } from "./technician-service-modality-editor";

const mock = vi.hoisted(() => {
  const maybeSingle = vi.fn(), rpc = vi.fn();
  const chain = { select: vi.fn(), eq: vi.fn(), maybeSingle };
  chain.select.mockReturnValue(chain); chain.eq.mockReturnValue(chain);
  return {chain, maybeSingle, rpc};
});
vi.mock("@/integrations/supabase/client", () => ({supabase:{from:()=>mock.chain,rpc:mock.rpc}}));
const initial = {id:"fixture-tech",updated_at:"2026-11-01T00:00:00+00:00",service_modalities:null};
beforeEach(() => {vi.clearAllMocks();mock.maybeSingle.mockReset();mock.rpc.mockReset();});
afterEach(cleanup);
describe("declaração do titular", () => {
  it("carrega ausência sem inferência, salva a escolha com versão e confirma a releitura", async () => {
    mock.maybeSingle.mockResolvedValueOnce({data:initial,error:null})
      .mockResolvedValueOnce({data:{...initial,updated_at:"2026-11-02T00:00:00+00:00",service_modalities:["remote"]},error:null});
    mock.rpc.mockResolvedValue({data:{state:"salvo",technician_id:"fixture-tech",updated_at:"2026-11-02T00:00:00+00:00"},error:null});
    render(<TechnicianServiceModalityEditor userId="fixture-owner" technicianId="fixture-tech" />);
    const select = await screen.findByRole("checkbox",{name:"Suporte remoto"}) as HTMLInputElement;
    expect(select.checked).toBe(false);
    expect((screen.getByRole("button",{name:"Salvar modalidades"}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(select);
    fireEvent.click(screen.getByRole("button",{name:"Salvar modalidades"}));
    await screen.findByText("Modalidades salvas e conferidas no servidor.");
    expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("eut_set_my_technician_modalities",{_modalities:["remote"],_expected_updated_at:initial.updated_at});
    expect(mock.chain.eq).toHaveBeenCalledWith("user_id","fixture-owner");
  });
  it("não declara sucesso após releitura divergente nem repete escrita", async () => {
    mock.maybeSingle.mockResolvedValue({data:initial,error:null});
    mock.rpc.mockResolvedValue({data:{state:"salvo",technician_id:"fixture-tech",updated_at:"other-version"},error:null});
    render(<TechnicianServiceModalityEditor userId="fixture-owner" technicianId="fixture-tech" />);
    fireEvent.click(await screen.findByRole("checkbox",{name:"Suporte remoto"}));
    fireEvent.click(screen.getByRole("button",{name:"Salvar modalidades"}));
    await screen.findByRole("button",{name:"Recarregar modalidades"});
    expect(screen.queryByText("Modalidades salvas e conferidas no servidor.")).toBeNull();
    await waitFor(()=>expect(mock.rpc).toHaveBeenCalledTimes(1));
  });
});
