import { createRoot } from "react-dom/client";
import { createRootRoute, createRoute, createRouter, RouterProvider, Outlet } from "@tanstack/react-router";
import { ServiceCatalogDiscovery } from "../../../src/routes/servicos";
import "../../../src/styles.css";

const categories = [
  { slug: "computadores", label: "Computadores e notebooks", description: "Diagnóstico de equipamento" },
  { slug: "redes", label: "Redes e conectividade", description: "Rede local" },
  { slug: "eletrica", label: "Elétrica", description: "Instalações" },
  { slug: "qa-longo", label: "Especialidade sintética " + "Longo".repeat(23), description: "Descrição sintética para testar quebra de texto" },
];
const services = [
  { slug: "manutencao-notebook", label: "Manutenção de notebooks", category_slug: "computadores", description: "" },
  { slug: "montagem-pc", label: "Montagem de computadores", category_slug: "computadores", description: "" },
  { slug: "configuracao-wifi", label: "Configuração de Wi-Fi", category_slug: "redes", description: "" },
  { slug: "reparos-eletricos", label: "Reparos elétricos", category_slug: "eletrica", description: "" },
  { slug: "qa-longo", label: "Serviço " + "Longo".repeat(23), category_slug: "qa-longo", description: "" },
];
function Harness() {
  return <main className="mx-auto max-w-6xl px-4 py-10"><h1>Catálogo — fixture sintética</h1>
    <ServiceCatalogDiscovery categories={categories} services={services} servicesUnavailable={false} />
  </main>;
}
const root = createRootRoute({ component: Outlet });
const index = createRoute({ getParentRoute: () => root, path: "/", component: Harness });
const directory = createRoute({ getParentRoute: () => root, path: "/tecnicos", component: () => <p>Diretório sintético</p> });
const specialty = createRoute({ getParentRoute: () => root, path: "/servicos/$categoria", component: () => <p>Especialidade sintética</p> });
const router = createRouter({ routeTree: root.addChildren([index, directory, specialty]), defaultPreload: false });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />);
