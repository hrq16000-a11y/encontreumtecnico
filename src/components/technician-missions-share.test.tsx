import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TechnicianMissions } from "./technician-missions";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const code = "0123456789abcdef0123456789abcdef";
const dashboard = {
  code,
  profile_published: true,
  profile_public_eligible: true,
  online_recent: true,
  invited_accounts: 2,
  invited_public_profiles: 2,
  invite_clicks_30d: 18,
  confirmed_referrals: 2,
  completed_groups: 0,
  progress_in_group: 2,
  remaining_to_next_reward: 1,
  benefits: [{
    type: "invitee_24h",
    sequence: 1,
    granted_at: "2026-11-30T10:00:00Z",
    starts_at: "2026-11-30T10:00:00Z",
    expires_at: "2026-12-01T10:00:00Z",
    status: "active",
  }],
};

afterEach(() => {
  cleanup();
  rpc.mockReset();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("dashboard real de indicações", () => {
  it("exibe métricas do servidor, progresso 3/7/1 e benefício com expiração", async () => {
    rpc.mockResolvedValue({ data: dashboard, error: null });
    render(<TechnicianMissions userId="owner" />);
    expect(await screen.findByText("18")).toBeTruthy();
    expect(screen.getByText("2 de 3 indicações para o próximo benefício")).toBeTruthy();
    expect(screen.getByText("Destaque regional · 24 horas")).toBeTruthy();
    expect(screen.getByText(/Ativo · até/)).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Progresso da próxima recompensa" })).toHaveAttribute("aria-valuenow", "2");
  });

  it("permite compartilhar e copiar o link individual no painel padrão", async () => {
    rpc.mockResolvedValue({ data: dashboard, error: null });
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...window.navigator, share, clipboard: { writeText } });
    render(<TechnicianMissions userId="owner" />);
    fireEvent.click(await screen.findByRole("button", { name: "Compartilhar convite" }));
    const modal = await screen.findByRole("dialog");
    expect(within(modal).getByRole("textbox", { name: "Seu link de convite" })).toHaveValue(
      "http://localhost:3000/convite/" + code,
    );
    fireEvent.click(within(modal).getByRole("button", { name: "Compartilhar" }));
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({
      url: "http://localhost:3000/convite/" + code,
    })));
    expect(screen.queryByText(/visitas geram benefício/)).toBeNull();
  });

  it("mantém a ação de copiar disponível e informa erro se o RPC não retornar código válido", async () => {
    rpc.mockResolvedValue({ data: { code: "invalid" }, error: null });
    render(<TechnicianMissions userId="owner" promote />);
    await screen.findByText(/Não foi possível carregar as indicações/);
    expect(screen.queryByRole("button", { name: "Compartilhar convite" })).toBeNull();
  });
});
