import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Share2 } from "lucide-react";

const db = supabase as unknown as SupabaseClient;
const STORAGE_KEY = "eut-pending-technician-invite";
const CODE_PATTERN = /^[0-9a-f]{32}$/;

type BenefitStatus = "available" | "scheduled" | "active" | "expired" | "revoked";
type ReferralBenefit = {
  type: "inviter_7d" | "invitee_24h" | "legacy_preserved";
  sequence: number;
  granted_at: string;
  starts_at: string | null;
  expires_at: string | null;
  status: BenefitStatus;
};
type MissionDashboard = {
  code: string;
  profile_published: boolean;
  profile_public_eligible: boolean;
  online_recent: boolean;
  invited_accounts: number;
  invited_public_profiles: number;
  invite_clicks_30d: number;
  confirmed_referrals: number;
  completed_groups: number;
  progress_in_group: number;
  remaining_to_next_reward: number;
  benefits: ReferralBenefit[];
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
const benefitLabels: Record<ReferralBenefit["type"], string> = {
  inviter_7d: "Destaque regional · 7 dias",
  invitee_24h: "Destaque regional · 24 horas",
  legacy_preserved: "Destaque anterior preservado",
};
const benefitStatusLabels: Record<BenefitStatus, string> = {
  available: "Aguardando perfil público elegível",
  scheduled: "Agendado",
  active: "Ativo",
  expired: "Encerrado",
  revoked: "Revogado",
};

function count(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function parseBenefits(value: unknown): ReferralBenefit[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    if (row["type"] !== "inviter_7d" && row["type"] !== "invitee_24h" && row["type"] !== "legacy_preserved") return [];
    if (row["status"] !== "available" && row["status"] !== "scheduled" && row["status"] !== "active" && row["status"] !== "expired" && row["status"] !== "revoked") return [];
    return [{
      type: row["type"],
      sequence: count(row["sequence"]),
      granted_at: typeof row["granted_at"] === "string" ? row["granted_at"] : "",
      starts_at: typeof row["starts_at"] === "string" ? row["starts_at"] : null,
      expires_at: typeof row["expires_at"] === "string" ? row["expires_at"] : null,
      status: row["status"],
    }];
  });
}

function parseDashboard(value: unknown): MissionDashboard | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row["code"] !== "string" || !CODE_PATTERN.test(row["code"])) return null;
  return {
    code: row["code"],
    profile_published: row["profile_published"] === true,
    profile_public_eligible: row["profile_public_eligible"] === true,
    online_recent: row["online_recent"] === true,
    invited_accounts: count(row["invited_accounts"]),
    invited_public_profiles: count(row["invited_public_profiles"]),
    invite_clicks_30d: count(row["invite_clicks_30d"]),
    confirmed_referrals: count(row["confirmed_referrals"]),
    completed_groups: count(row["completed_groups"]),
    progress_in_group: Math.min(2, count(row["progress_in_group"])),
    remaining_to_next_reward: Math.min(3, Math.max(1, count(row["remaining_to_next_reward"]) || 3)),
    benefits: parseBenefits(row["benefits"]),
  };
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export function TechnicianMissions({ userId, promote = false }: { userId: string; promote?: boolean }) {
  const [dashboard, setDashboard] = useState<MissionDashboard | null>(null);
  const [link, setLink] = useState("");
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function inviteUrl(code: string) {
    return (promote ? "https://www.encontreumtecnico.com.br" : window.location.origin) + "/convite/" + code;
  }

  async function refresh() {
    const { data, error } = await db.rpc("eut_my_referral_dashboard");
    const summary = !error ? parseDashboard(data) : null;
    if (!summary) throw new Error("Unable to load missions");
    setDashboard(summary);
    setLink(inviteUrl(summary.code));
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setDashboard(null);
    setLink("");
    setMessage(null);
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      setPendingCode(stored && CODE_PATTERN.test(stored) ? stored : null);
    } catch {
      setPendingCode(null);
    }
    void Promise.resolve(db.rpc("eut_my_referral_dashboard")).then(({ data, error }) => {
      if (!active) return;
      const summary = !error ? parseDashboard(data) : null;
      if (!summary) {
        setMessage("Não foi possível carregar as indicações. Tente atualizar o painel.");
      } else {
        setDashboard(summary);
        setLink(inviteUrl(summary.code));
      }
      setLoading(false);
    }).catch(() => {
      if (active) {
        setMessage("A central de indicações está temporariamente indisponível.");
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
      await navigator.share({
        title: "Convite gratuito — Encontre um Técnico",
        text: "Conheça nossa rede de assistência técnica. Cadastro gratuito para o prestador, sem mensalidade.",
        url: link,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      await copyLink();
    }
  }

  function rejectInvitation() {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* Storage may be disabled. */ }
    setPendingCode(null);
    setMessage("Convite descartado. Seu cadastro permanece gratuito.");
  }

  const progress = dashboard?.progress_in_group ?? 0;
  const progressPercent = Math.round((progress / 3) * 100);

  return (
    <section className="mt-5 rounded-xl border border-border bg-card p-5" aria-label="Minhas indicações e benefícios">
      <h2 className="text-lg font-semibold text-card-foreground">Indicações e benefícios</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Acompanhe visitas consentidas, novos técnicos confirmados e seus períodos reais de destaque.
        Participar é voluntário: não há mensalidade, comissão ou pagamento para aparecer.
      </p>
      {loading ? <p className="mt-4 text-sm text-muted-foreground">Carregando seu painel de indicações…</p> : dashboard && (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-xs font-medium text-muted-foreground">Visitas únicas · 30 dias</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{dashboard.invite_clicks_30d}</p>
              <p className="mt-1 text-xs text-muted-foreground">Somente visitantes que consentiram com analytics</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-xs font-medium text-muted-foreground">Novos técnicos confirmados</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{dashboard.confirmed_referrals}</p>
              <p className="mt-1 text-xs text-muted-foreground">{dashboard.completed_groups} meta(s) de três concluída(s)</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-xs font-medium text-muted-foreground">Perfil e disponibilidade</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{dashboard.profile_public_eligible ? "Elegível para destaque" : dashboard.profile_published ? "Publicado · falta elegibilidade pública" : "Perfil ainda não publicado"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{dashboard.online_recent ? "Disponível recentemente" : "Sem presença recente"}</p>
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold text-foreground">Próximo destaque regional</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              A cada três novos técnicos confirmados após o início do programa, o indicador recebe sete dias de destaque regional. Cada novo técnico indicado pode receber 24 horas quando seu perfil estiver publicamente elegível. Serviço compatível e proximidade continuam prioritários.
            </p>
            <div className="mt-3 flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-foreground">{progress} de 3 indicações para o próximo benefício</span>
              <span className="text-xs tabular-nums text-muted-foreground">{dashboard.remaining_to_next_reward} restante(s)</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Progresso da próxima recompensa" aria-valuemin={0} aria-valuemax={3} aria-valuenow={progress}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: String(progressPercent) + "%" }} />
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">Histórico de benefícios</h3>
              <span className="text-xs text-muted-foreground">{dashboard.benefits.length} registro(s)</span>
            </div>
            {dashboard.benefits.length ? (
              <ul className="mt-3 space-y-3">
                {dashboard.benefits.map((benefit) => {
                  const expires = formatDate(benefit.expires_at);
                  return (
                    <li key={benefit.type + "-" + benefit.sequence} className="flex flex-wrap items-start justify-between gap-2 border-t border-border pt-3 first:border-0 first:pt-0">
                      <div>
                        <p className="text-sm font-medium text-foreground">{benefitLabels[benefit.type]}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {benefitStatusLabels[benefit.status]}
                          {expires ? " · " + (benefit.status === "active" ? "até " : "expira em ") + expires : ""}
                        </p>
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">#{benefit.sequence}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Nenhum benefício registrado até agora. Seu progresso será atualizado quando novas indicações forem confirmadas.</p>
            )}
          </div>

          <div className="mt-5 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold text-foreground">Seu link individual de indicação</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Convide somente profissionais interessados. Uma visita não é uma indicação: o benefício depende de cadastro técnico confirmado, associação válida e perfil público elegível.
            </p>
            <input aria-label="Meu link de indicação" readOnly value={link} onFocus={(event) => event.currentTarget.select()}
              className="mt-3 min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void copyLink()} disabled={!link || saving}
                className="min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                Copiar link
              </button>
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" disabled={!link || saving} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary px-4 text-sm font-semibold text-primary">
                    <Share2 className="h-4 w-4" aria-hidden="true" /> Compartilhar convite
                  </button>
                </DialogTrigger>
                <DialogContent className="w-[calc(100%-2rem)] max-h-[90dvh] max-w-md overflow-y-auto rounded-xl">
                  <DialogHeader>
                    <DialogTitle>Compartilhe seu convite</DialogTitle>
                    <DialogDescription>O painel separa visitas consentidas de indicações confirmadas. Compartilhar o link não gera benefício por si só.</DialogDescription>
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
              <button type="button" disabled={saving} onClick={() => void refresh().then(() => setMessage("Painel atualizado com dados do servidor.")).catch(() => setMessage("Não foi possível atualizar agora."))}
                className="min-h-11 rounded-md border border-input px-4 py-2 text-sm font-semibold text-foreground">
                Atualizar painel
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              As visitas são contadas uma vez por navegador por dia e somente quando o visitante aceita analytics. Não armazenamos IP, telefone, e-mail ou conteúdo pessoal para essa métrica.
            </p>
          </div>
        </>
      )}
      {pendingCode && (
        <div className="mt-5 rounded-lg border border-primary/30 bg-muted/30 p-4">
          <h3 className="text-sm font-semibold text-foreground">Você chegou por um convite?</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Confirme a associação somente se recebeu esse convite de um prestador. A indicação não altera seus preços, sua autonomia ou seus dados.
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
        Proximidade e serviço compatível continuam mais importantes que indicações. Não há bônus financeiro, certificação ou posição garantida.
      </p>
    </section>
  );
}
