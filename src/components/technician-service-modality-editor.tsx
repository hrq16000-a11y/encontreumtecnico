import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { declaredServiceModalities, type ServiceModality } from "@/lib/service-modality-contract";
import { ServiceModalityFields } from "./service-modality-fields";

const db = supabase as unknown as SupabaseClient;
type Snapshot = { id: string; updated_at: string; service_modalities: unknown };

export function TechnicianServiceModalityEditor({ userId, technicianId }: { userId: string; technicianId: string }) {
  const identity = userId + ":" + technicianId;
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState<ServiceModality[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function readSnapshot() {
    const { data, error } = await db.from("technicians").select("id,updated_at,service_modalities")
      .eq("id", technicianId).eq("user_id", userId).eq("status", "aprovado").maybeSingle();
    if (error || data?.id !== technicianId || typeof data.updated_at !== "string" ||
      !(data.service_modalities === null || Array.isArray(data.service_modalities))) throw new Error("read");
    return data as Snapshot;
  }

  useEffect(() => {
    let live = true;
    setSnapshot(null); setSelected([]); setLoading(true); setMessage(""); setSaving(false);
    void readSnapshot().then(row => {
      if (!live || currentIdentity.current !== identity) return;
      setSnapshot(row); setSelected(declaredServiceModalities(row.service_modalities));
    }).catch(() => {
      if (live && currentIdentity.current === identity) setMessage("Não foi possível carregar as modalidades salvas. Recarregue antes de editar.");
    }).finally(() => { if (live && currentIdentity.current === identity) setLoading(false); });
    return () => { live = false; };
  }, [identity, revision]);

  const baseline = declaredServiceModalities(snapshot?.service_modalities);
  const changed = JSON.stringify(declaredServiceModalities(selected)) !== JSON.stringify(baseline);

  async function save() {
    if (!snapshot || !changed || saving || loading) return;
    const owner = identity;
    const wanted = declaredServiceModalities(selected);
    const valid = () => mounted.current && currentIdentity.current === owner;
    setSaving(true); setMessage("");
    try {
      const { data, error } = await db.rpc("eut_set_my_technician_modalities", {
        _modalities: wanted, _expected_updated_at: snapshot.updated_at,
      });
      if (!valid()) return;
      if (error || data?.state !== "salvo" || data?.technician_id !== technicianId || typeof data.updated_at !== "string") {
        setSnapshot(null);
        setMessage("Não foi possível confirmar o salvamento. Recarregue a ficha antes de tentar novamente.");
        return;
      }
      const persisted = await readSnapshot();
      if (!valid()) return;
      if (persisted.updated_at !== data.updated_at ||
        JSON.stringify(declaredServiceModalities(persisted.service_modalities)) !== JSON.stringify(wanted)) {
        setSnapshot(null); setMessage("O servidor respondeu, mas a releitura não confirmou as modalidades. Recarregue antes de repetir.");
        return;
      }
      setSnapshot(persisted); setSelected(wanted);
      setMessage("Modalidades salvas e conferidas no servidor.");
    } catch {
      if (valid()) { setSnapshot(null); setMessage("Falha de conexão. Recarregue antes de repetir o salvamento."); }
    } finally { if (valid()) setSaving(false); }
  }

  return <section className="mt-5 space-y-3 rounded-xl border border-border bg-card p-4" aria-label="Declaração de modalidades">
    {loading ? <p role="status" className="text-sm text-muted-foreground">Carregando modalidades…</p> :
      snapshot ? <>
        <ServiceModalityFields value={selected} onChange={setSelected} disabled={saving} />
        <button type="button" disabled={saving || !changed} onClick={() => void save()}
          className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {saving ? "Salvando…" : "Salvar modalidades"}
        </button>
      </> : <button type="button" onClick={() => setRevision(n => n+1)}
        className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold text-foreground">Recarregar modalidades</button>}
    {message && <p role="status" className="text-sm leading-5 text-foreground">{message}</p>}
  </section>;
}
