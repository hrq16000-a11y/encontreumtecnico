import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TechnicianMissions } from "./technician-missions";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const code = "0123456789abcdef0123456789abcdef";

afterEach(() => {
  cleanup();
  rpc.mockReset();
  vi.unstubAllGlobals();
});

describe("divulgação de convite real no painel", () => {
  it("abre dialog com convite oficial, oferece compartilhamento e não inventa benefício", async () => {
    rpc.mockResolvedValue({
      data: {
        code,
        profile_published: true,
        online_recent: true,
        invited_accounts: 1,
        invited_public_profiles: 1,
      },
      error: null,
    });
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...window.navigator, share });
    render(<TechnicianMissions userId="owner" promote />);
    fireEvent.click(await screen.findByRole("button", { name: "Compartilhar convite" }));
    const modal = await screen.findByRole("dialog");
    expect(within(modal).getByRole("textbox", { name: "Seu link de convite" })).toHaveValue(
      "https://www.encontreumtecnico.com.br/convite/" + code,
    );
    expect(within(modal).getByText(/não de cliques/)).toBeTruthy();
    fireEvent.click(within(modal).getByRole("button", { name: "Compartilhar" }));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith(
        expect.objectContaining({ url: "https://www.encontreumtecnico.com.br/convite/" + code }),
      ),
    );
    expect(screen.queryByText(/7 dias de destaque/)).toBeNull();
  });

  it("não exibe ação de divulgação sem código válido", async () => {
    rpc.mockResolvedValue({ data: { code: "invalid" }, error: null });
    render(<TechnicianMissions userId="owner" promote />);
    await screen.findByText(/Não foi possível carregar/);
    expect(screen.queryByRole("button", { name: "Compartilhar convite" })).toBeNull();
  });
});
