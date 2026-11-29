import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabase } from "@/integrations/supabase/client";
import { Sheet } from "@/components/ui/sheet";
import { AdminTechnician360SheetContent } from "@/components/admin-technician-360-sheet";
import "@/styles.css";

declare global {
  interface Window {
    __eutQaReady?: boolean;
    __eutQaError?: string;
  }
}

const recordId = import.meta.env.VITE_QA_RECORD_ID as string;
const record = {
  key: `portal:${recordId}`,
  name: "Técnico sintético QA 346",
  location: "Curitiba/PR",
  specialty: "Informática",
  createdAt: "2026-11-29T03:00:00.000Z",
  updatedAt: "2026-11-29T03:00:00.000Z",
  demo: false,
  portalId: recordId,
  registry: {
    technician_id: recordId,
    display_name: "Técnico sintético QA 346",
    origin: "manual" as const,
    source_id: "manual:qa-346",
    city_ibge_id: 4106902,
    ddd: "41",
    region_approx: "Curitiba e região",
    category_slugs: ["informatica"],
    service_slugs: ["manutencao-de-computadores"],
    admin_active: true,
    is_demo: false,
    archived: false,
    contact_last4: "1234",
    updated_at: "2026-11-29T03:00:00.000Z",
    total_count: 1,
  },
};

function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!import.meta.env.VITE_QA_SUPABASE_URL?.startsWith("http://127.0.0.1:54321")) {
      window.__eutQaError = "The browser fixture is not connected to local Supabase.";
      return;
    }
    void supabase.auth.setSession({
      access_token: import.meta.env.VITE_QA_ACCESS_TOKEN as string,
      refresh_token: import.meta.env.VITE_QA_REFRESH_TOKEN as string,
    }).then(async ({ data, error }) => {
      if (error || !data.session) throw error ?? new Error("No local GoTrue session");
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw userError ?? new Error("No authenticated local user");
      window.__eutQaReady = true;
      setReady(true);
    }).catch((error: unknown) => {
      window.__eutQaError = error instanceof Error ? error.message : "Local authentication failed";
    });
  }, []);

  if (!ready) return <main className="p-6 text-sm">Autenticando sessão sintética local…</main>;
  return (
    <Sheet open onOpenChange={() => undefined}>
      <AdminTechnician360SheetContent
        record={record}
        state="active"
        onEdit={() => undefined}
      />
    </Sheet>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
