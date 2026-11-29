import { ClipboardList, LayoutDashboard, MessageCirclePlus, UserRound } from "lucide-react";
import { AccountWorkspaceNavigation } from "./account-workspace-navigation";
import {
  CLIENT_PANEL_TABS,
  clientTabHref,
  type ClientPanelTab,
} from "@/lib/client-panel-navigation";

const icons = {
  inicio: LayoutDashboard,
  novo: MessageCirclePlus,
  pedidos: ClipboardList,
  conta: UserRound,
};

export function ClientPanelNavigation({
  active,
  onChange,
}: {
  active: ClientPanelTab;
  onChange: (tab: ClientPanelTab) => void;
}) {
  const entries = CLIENT_PANEL_TABS.map((tab) => ({
    ...tab,
    icon: icons[tab.key],
    href: clientTabHref(tab.key),
    primary: tab.key !== "conta",
  }));
  return (
    <AccountWorkspaceNavigation
      active={active}
      onChange={onChange}
      label="Navegação do painel do cliente"
      groups={[
        { name: "Atendimento", destinations: entries.filter((item) => item.key !== "conta") },
        { name: "Conta", destinations: entries.filter((item) => item.key === "conta") },
      ]}
    />
  );
}
