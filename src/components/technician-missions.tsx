import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Share2 } from "lucide-react";

const db = supabase as unknown as SupabaseClient;
const STORAGE_KEY = "eut-pending-technician-invite";
const CODE_PATTERN = /^[0-9a-f]{32}$/;

type MissionDashboard = {
  code: string;
  profile_published: boolean;
  online_recent: boolean;
  invited_accounts: number;
  invited_public_profiles: number;
};

const claimMessages: Record<string, string> = {
  registrado: "Convite associado à sua conta de técnico. Obrigado por participar!",
  ja_registrado: "Este convite já está associado à sua conta.",
  convite_ja_vinculado: "Sua conta já está vinculada a outro convite. Não é possível trocar a indicação.",
  codigo_invalido: "O convite não foi encontrado ou não é válido.",
  codigo_indisponivel: "Este convite não está mais disponível.",
  autoindicacao_bloqueada: "Não é possível usar seu próprio convite.",
  prazo_encerrado: "O prazo de associação do convite terminou. A participação na rede continua gratuita.",
};

export function TechnicianMissions({ userId, promote = false }: { userId: string; promote?: boolean }) {
  const [dashboard, setDashboard] = useState<MissionDashboard | null>(null);
  const [link, setLink] = useState("");
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const { data, error } = await db.rpc("eut_my_referral_dashboard");
    if (error || !data || typeof data.code !== "string" || !CODE_PATTERN.test(data.code)) {
      throw new Error("Unable to load missions");
    }
    const summary: MissionDashboard = {
      code: data.code,
      profile_published: data.profile_published === true,
      online_recent: data.online_recent === true,
      invited_accounts: Math.max(0, Number(data.invited_accounts) || 0),
      invited_public_profiles: Math.max(0, Number(data.invited_public_profiles) || 0),
    };
    setDashboard(summary);
    setLink(`${promote ? "https://www.encontreumtecnico.com.br" : window.location.origin}/convite/${summary.code}`);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setDashboard(null);
    setLink("");
    setMessage(null);
    const stored = sessionStorage.getItem(STORAGE_KEY);
    setPendingCode(stored && CODE_PATTERN.test(stored) ? stored : null);
    void Promise.resolve(db.rpc("eut_my_referral_dashboard")).then(({ data, error }) => {
      if (!active) return;
      if (error || !data || typeof data.code !== "string" || !CODE_PATTERN.test(data.code)) {
        setMessage("Não foi possível carregar as missões. Tente atualizar o painel.");
      } else {
        setDashboard({
          code: data.code,
          profile_published: data.profile_published === true,
          online_recent: data.online_recent === true,
          invited_accounts: Math.max(0, Number(data.invited_accounts) || 0),
          invited_public_profiles: Math.max(0, Number(data.invited_public_profiles) || 0),
        });
        setLink(`${promote ? "https://www.encontreumtecnico.com.br" : window.location.origin}/convite/${data.code}`);
      }
      setLoading(false);
    }).catch(() => {
      if (active) {
        setMessage("A central de missões está temporariamente indisponível.");
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, [userId, promote]);

  async function acceptInvitation() {
    if (!pendingCode || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const { data, error } = await db.rpc("eut_accept_technician_invite", { _code: pendingCode });
      if (error || typeof data !== "string") {
        setMessage("Não foi possível associar o convite. Tente novamente.");
        return;
      }
      setMessage(claimMessages[data] ?? "Não foi possível concluir a associação deste convite.");
      if (data in claimMessages) {
        sessionStorage.removeItem(STORAGE_KEY);
        setPendingCode(null);
      }
      await refresh();
    } catch {
      setMessage("Não foi possível validar o convite agora. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link de indicação copiado.");
    } catch {
      setMessage("Não foi possível copiar automaticamente. Selecione o endereço abaixo para copiar.");
    }
  }

  async function shareInvitation() {
    if (!link) return;
    if (!navigator.share) { await copyLink(); return; }
    try {
      await navigator.share({ title: "Convite gratuito — Encontre um Técnico", text: "Conheça nossa rede de assistência técnica. Cadastro gratuito para o prestador, sem mensalidade.", url: link });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await copyLink();
    }
  }

  function rejectInvitation() {
    sessionStorage.removeItem(STORAGE_KEY);
    setPendingCode(null);
    setMessage("Convite descartado. Seu cadastro permanece gratuito.");
  }

  return (
    <section className="mt-5 rounded-xl border border-border bg-card p-5" aria-label="Minhas missões e convites">
      <h2 className="text-lg font-semibold text-card-foreground">Minhas missões e indicações</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Participe para manter suas informações atualizadas e colaborar com a rede. As missões
        são voluntárias: não há mensalidade, obrigação de convidar pessoas ou pagamento para aparecer.
      </p>
      {loading ? <p className="mt-4 text-sm text-muted-foreground">Carregando missões…</p> : dashboard && (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-sm font-semibold text-foreground">Perfil completo</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {dashboard.profile_published ? "Perfil publicado" : "Complete cidade e serviços para publicar"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-sm font-semibold text-foreground">Presença no painel</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {dashboard.online_recent ? "Online recentemente" : "Offline — ative a disponibilidade quando puder atender"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-sm font-semibold text-foreground">Convidar técnicos</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {dashboard.invited_accounts} indicação(ões) associada(s);
                {" "}{dashboard.invited_public_profiles} com perfil público
              </p>
            </div>
          </div>
          <div className="mt-5 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold text-foreground">Recompensa: destaque na busca</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Após duas indicações de técnicos que publicarem seus próprios perfis,
              seu cadastro recebe o selo Destaque por indicações e prioridade apenas
              entre profissionais da mesma região e disponibilidade. Serviço compatível
              e localização vêm primeiro. Não existe bônus financeiro.
            </p>
            <p className="mt-2 text-sm font-semibold text-foreground">
              {dashboard.invited_public_profiles >= 2
                ? "Destaque habilitado para perfil publicado."
                : `Progresso: ${dashboard.invited_public_profiles} de 2 perfis indicados e publicados.`}
            </p>
          </div>
          <div className="mt-5 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold text-foreground">Seu link exclusivo de indicação</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Convide somente pessoas interessadas em prestar serviços. O crédito de indicação
              é registrado uma vez por novo técnico; só consideramos perfil público quando ele
              completar o próprio cadastro. Não envie mensagens indesejadas.
            </p>
            <input aria-label="Meu link de indicação" readOnly value={link} onFocus={(e) => e.currentTarget.select()}
              className="mt-3 min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void copyLink()} disabled={!link || saving}
                className="min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                Copiar link
              </button>
              {promote && (
                <Dialog>
                  <DialogTrigger asChild>
                    <button type="button" disabled={!link || saving} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary px-4 text-sm font-semibold text-primary">
                      <Share2 className="h-4 w-4" aria-hidden="true" /> Compartilhar convite
                    </button>
                  </DialogTrigger>
                  <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-xl max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Ajude nossa rede a crescer</DialogTitle>
                      <DialogDescription>Convide profissionais de confiança. O cadastro é gratuito e as indicações são voluntárias. O progresso depende de novos cadastros associados, não de cliques.</DialogDescription>
                    </DialogHeader>
                    <label className="grid gap-1 text-sm font-medium">
                      Seu link de convite
                      <input readOnly value={link} onFocus={(event) => event.currentTarget.select()} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => void copyLink()} className="min-h-11 rounded-md border border-input px-4 text-sm font-semibold">Copiar convite</button>
                      <button type="button" onClick={() => void shareInvitation()} className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">Compartilhar</button>
                    </div>
                    {message && <p role="status" className="text-sm">{message}</p>}
                  </DialogContent>
                </Dialog>
              )}
              <button type="button" disabled={saving} onClick={() => void refresh().then(() => setMessage("Missões atualizadas.")).catch(() => setMessage("Não foi possível atualizar agora."))}
                className="min-h-11 rounded-md border border-input px-4 py-2 text-sm font-semibold text-foreground">
                Atualizar missões
              </button>
            </div>
          </div>
        </>
      )}
      {pendingCode && (
        <div className="mt-5 rounded-lg border border-primary/30 bg-muted/30 p-4">
          <h3 className="text-sm font-semibold text-foreground">Você chegou por um convite?</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Confirme a associação somente se recebeu esse convite de um prestador. A indicação
            não altera seus preços, sua autonomia, sua visibilidade nem os dados do WordPress.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void acceptInvitation()} disabled={saving || loading}
              className="min-h-11 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {saving ? "Associando…" : "Confirmar convite recebido"}
            </button>
            <button type="button" onClick={rejectInvitation} disabled={saving}
              className="min-h-11 rounded-md border border-input px-3 py-2 text-sm font-semibold text-foreground">
              Não aceitar
            </button>
          </div>
        </div>
      )}
      {message && <p role="status" className="mt-4 text-sm text-foreground">{message}</p>}
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Proximidade e serviço compatível continuam mais importantes que indicações. Esta etapa
        apenas mostra seu progresso; não existe bônus financeiro, certificação ou posição garantida.
      </p>
    </section>
  );
}
