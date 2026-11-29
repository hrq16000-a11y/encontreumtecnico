export const CLIENT_PANEL_TABS = [
  { key: "inicio", label: "Visão geral", description: "Atalhos e resumo dos pedidos" },
  {
    key: "novo",
    label: "Pedir ajuda",
    description: "Descreva o problema e registre uma necessidade",
  },
  { key: "pedidos", label: "Meus pedidos", description: "Histórico e respostas privadas" },
  { key: "conta", label: "Minha conta", description: "Identidade e recuperação de cadastro" },
] as const;

export type ClientPanelTab = (typeof CLIENT_PANEL_TABS)[number]["key"];
const PREFIX = "#eut-cliente-";

export function clientTabHref(tab: ClientPanelTab): string {
  return PREFIX + tab;
}

export function clientTabFromHash(hash: string): ClientPanelTab | null {
  return CLIENT_PANEL_TABS.find((item) => clientTabHref(item.key) === hash)?.key ?? null;
}

/** A direct, regional or restored triage request must not be hidden by the overview. */
export function initialClientTab(hash: string, requestIntent: boolean): ClientPanelTab {
  return clientTabFromHash(hash) ?? (requestIntent ? "novo" : "inicio");
}
