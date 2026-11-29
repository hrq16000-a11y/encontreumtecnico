import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { acceptClientLinkProof, isExactUuid, isProofSecret, type LinkRpc } from "@/lib/client-link-proof-client";

const rpcDefault: LinkRpc = (name, args) => (supabase as unknown as SupabaseClient).rpc(name, args);
const field = "min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm";
export function ClientLinkProofAccept({ rpc = rpcDefault }: { rpc?: LinkRpc }) {
  const [open, setOpen] = useState(false);
  const [proofId, setProofId] = useState("");
  const [secret, setSecret] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState<"idle" | "busy" | "accepted" | "uncertain">("idle");
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || status !== "idle" || !confirm || !isExactUuid(proofId) || !isProofSecret(secret)) return;
    locked.current = true; setStatus("busy");
    const code = secret;
    setSecret(""); setConfirm(false);
    try {
      const outcome = await acceptClientLinkProof(rpc, proofId, code, true);
      if (mounted.current) setStatus(outcome === "accepted" ? "accepted" : "uncertain");
    } finally { locked.current = false; }
  }
  return <section className="mt-4 min-w-0 rounded-xl border p-3" aria-label="Confirmar vínculo de cadastro" data-ph-no-capture data-ph-no-record>
    <button type="button" aria-expanded={open} disabled={status === "busy"} className="min-h-11 text-left text-sm font-semibold text-primary"
      onClick={() => { setSecret(""); setConfirm(false); setOpen((v) => !v); }}>Recebi um código de vínculo de cadastro</button>
    {open && <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Use somente a referência e o código recebidos da equipe por um canal já verificado. A confirmação não altera seu login, não libera contatos nem representa consentimento comercial.</p>
      {status === "accepted" ? <p role="status" className="text-sm font-semibold">Confirmação recebida. O vínculo ainda depende da revisão do administrador.</p>
        : status === "uncertain" ? <p role="alert" className="text-sm">Não foi possível confirmar o aceite. Solicite à equipe a consulta pela referência da prova antes de tentar novamente. Nenhum vínculo foi confirmado nesta tela.</p>
        : <form onSubmit={submit} className="space-y-3">
          <fieldset disabled={status === "busy"} className="min-w-0 space-y-3">
            <label className="grid gap-1 text-sm">Referência da prova
              <input className={field} value={proofId} autoComplete="off" maxLength={36} spellCheck={false}
                onChange={(e) => setProofId(e.target.value.trim().toLowerCase())} />
            </label>
            <label className="grid gap-1 text-sm">Código de uso único
              <input className={field} type="password" autoComplete="off" maxLength={64} spellCheck={false} value={secret}
                onChange={(e) => setSecret(e.target.value.trim())} />
            </label>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
              Confirmo que solicitei que esta ficha seja associada à minha conta.</label>
            <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
              disabled={!confirm || !isExactUuid(proofId) || !isProofSecret(secret) || status === "busy"}>Confirmar titularidade</button>
          </fieldset>
          {status === "busy" && <p role="status" className="text-xs">Verificando…</p>}
        </form>}
    </div>}
  </section>;
}
