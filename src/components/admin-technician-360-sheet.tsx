import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  auditActionLabel,
  normalizeTechnicianAuditRows,
  technicianAuditTargets,
} from "@/lib/admin-technician-audit-history";
import type { AdminTechnicianRegistryRecord } from "@/components/admin-technician-record-editor";
import { AdminTechnicianContactAccess } from "@/components/admin-technician-contact-access";
import { AdminTechnicianIdentityEditor } from "@/components/admin-technician-identity-editor";
import {
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, MapPin, Pencil } from "lucide-react";

type Technician360Snapshot = {
  key: string;
  name: string;
  location: string;
  specialty: string | null;
  createdAt?: string;
  importedAt?: string;
  updatedAt?: string;
  portalId?: string;
  wpPostId?: number;
  cityIbgeId?: number;
  registry?: AdminTechnicianRegistryRecord;
  demo?: boolean;
};

type TechnicianState = "active" | "inactive" | "review";

function formatDate(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "Não informado";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(value));
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-background/80 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

const auditDb = supabase as unknown as SupabaseClient;

function formatAuditDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function TechnicianAuditHistory({ record }: { record: Technician360Snapshot }) {
  const targets = useMemo(() => technicianAuditTargets(record), [
    record.demo,
    record.registry?.technician_id,
    record.registry?.origin,
    record.registry?.source_id,
    record.portalId,
    record.wpPostId,
  ]);
  const [events, setEvents] = useState<ReturnType<typeof normalizeTechnicianAuditRows>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    if (!targets.length) {
      setEvents([]);
      setLoading(false);
      setError(false);
      return () => { active = false; };
    }
    setLoading(true);
    setError(false);
    void (async () => {
      try {
        const groups = await Promise.all(targets.map(async (target) => {
          const { data, error: queryError } = await auditDb
            .from("eut_admin_management_log")
            .select("id,actor_id,action,reason,created_at")
            .eq("target_type", target.targetType)
            .eq("target_key", target.targetKey)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(20);
          if (queryError || !Array.isArray(data)) throw new Error("audit_unavailable");
          return normalizeTechnicianAuditRows(data, target.sourceLabel);
        }));
        const merged = groups.flat().sort((a, b) =>
          Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id));
        if (active) setEvents(merged.slice(0, 20));
      } catch {
        if (active) {
          setEvents([]);
          setError(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [targets, attempt]);

  return (
    <section aria-label="Histórico de auditoria administrativa" className="space-y-3">
      <div className="rounded-lg border border-border bg-background/80 p-3">
        <h3 className="font-semibold">Histórico de auditoria administrativa</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Consulta somente leitura. O Supabase exige sessão autenticada com papel de administrador.
          São exibidos apenas ação, data, responsável e justificativa sanitizada; estados internos e contatos não são carregados.
        </p>
      </div>
      {record.demo ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          Demonstração protegida. O histórico desta ficha não foi consultado.
        </p>
      ) : !targets.length ? (
        <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
          Esta origem ainda não possui uma identidade de auditoria vinculada. Nenhuma correspondência por nome foi tentada.
        </p>
      ) : loading ? (
        <p role="status" className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
          Carregando histórico administrativo…
        </p>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm">
          <p>Não foi possível consultar o histórico com esta sessão. Nenhum dado foi alterado.</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)}
            className="mt-2 min-h-10 rounded-lg border border-input px-3 font-semibold">
            Tentar novamente
          </button>
        </div>
      ) : events.length === 0 ? (
        <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground">
          Nenhum evento de auditoria encontrado para as identidades vinculadas nesta tabela. Isso não exclui histórico em outros módulos.
        </p>
      ) : (
        <ol className="space-y-2">
          {events.map((event) => (
            <li key={event.id + event.sourceLabel} className="rounded-lg border border-border bg-background/80 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <strong className="text-sm">{auditActionLabel(event.action)}</strong>
                <time dateTime={event.createdAt} className="text-xs text-muted-foreground">
                  {formatAuditDate(event.createdAt)}
                </time>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {event.sourceLabel} · {event.actorId.length >= 6
                  ? `Administrador · …${event.actorId.slice(-6)}`
                  : "Administrador"}
              </p>
              <p className="mt-2 break-words text-sm">{event.reason}</p>
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-muted-foreground">
        Esta linha do tempo cobre somente eventos gravados em eut_admin_management_log.
        Solicitações e interações de atendimento ainda não estão integradas a esta ficha; ausência de evento aqui não comprova ausência de histórico fora desta tabela.
      </p>
    </section>
  );
}

export function AdminTechnician360SheetContent({
  record,
  state,
  onEdit,
}: {
  record: Technician360Snapshot;
  state: TechnicianState;
  onEdit: () => void;
}) {
  const status =
    state === "active"
      ? "Ativo"
      : state === "inactive"
        ? "Suspenso / arquivado"
        : "Situação não confirmada";
  const registry = record.registry;
  const reference =
    registry?.technician_id ??
    record.portalId ??
    (record.wpPostId !== undefined ? `WP ${record.wpPostId}` : null);

  return (
    <SheetContent
      side="right"
      className="flex h-dvh w-full max-w-full flex-col gap-0 overflow-hidden p-0 sm:w-[min(92vw,42rem)] sm:max-w-[42rem] motion-reduce:transition-none"
    >
      <div className="shrink-0 border-b border-border px-4 pb-4 pt-6 pr-12 sm:px-6 sm:pr-12">
        <SheetHeader className="text-left">
          <SheetTitle className="break-words text-xl">Ficha 360° · {record.name}</SheetTitle>
          <SheetDescription>
            Visão administrativa consolidada dos dados já disponíveis.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span
            className={
              "rounded-full px-2.5 py-1 font-semibold " +
              (state === "active"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : state === "inactive"
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "bg-muted text-muted-foreground")
            }
          >
            {status}
          </span>
          {record.demo && (
            <span className="rounded-full bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-300">
              Demonstração protegida
            </span>
          )}
          <span className="inline-flex min-w-0 items-center gap-1 break-words text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {record.location}
          </span>
        </div>
      </div>

      <Tabs defaultValue="cadastro" className="flex min-h-0 flex-1 flex-col px-4 pt-3 sm:px-6">
        <TabsList
          aria-label="Seções da ficha administrativa"
          className="grid h-auto shrink-0 grid-cols-2 gap-1 sm:grid-cols-4"
        >
          <TabsTrigger className="min-h-10 min-w-0 px-2 text-xs" value="cadastro">
            Cadastro
          </TabsTrigger>
          <TabsTrigger className="min-h-10 min-w-0 px-2 text-xs" value="atuacao">
            Atuação
          </TabsTrigger>
          <TabsTrigger className="min-h-10 min-w-0 px-2 text-xs" value="contato">
            Contato
          </TabsTrigger>
          <TabsTrigger className="min-h-10 min-w-0 px-2 text-xs" value="historico">
            Histórico
          </TabsTrigger>
        </TabsList>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-5 pt-2">
          <TabsContent value="cadastro" className="mt-0 space-y-3">
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Detail label="Nome profissional">{record.name}</Detail>
              <Detail label="Situação operacional">{status}</Detail>
              <Detail label="Localidade informada">{record.location}</Detail>
              <Detail label="Município IBGE">
                {registry?.city_ibge_id ?? record.cityIbgeId ?? "Não informado"}
              </Detail>
              <Detail label="Cadastro">{formatDate(record.createdAt)}</Detail>
              <Detail label="Última atualização">
                {formatDate(record.updatedAt ?? registry?.updated_at)}
              </Detail>
            </dl>
            {registry?.archived && (
              <p
                role="status"
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-foreground"
              >
                Registro arquivado. Esta ficha não altera suspensões nem restaura contatos.
              </p>
            )}
          </TabsContent>
          <TabsContent value="atuacao" className="mt-0 space-y-3">
            <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Detail label="Categoria / especialidade">
                {record.specialty || "Não informada"}
              </Detail>
              <Detail label="Cobertura declarada">
                {registry?.region_approx || record.location}
              </Detail>
              <Detail label="DDD de referência">
                {registry?.ddd ? `${registry.ddd} · região aproximada` : "Não informado"}
              </Detail>
              <Detail label="Serviços cadastrados">
                {registry?.service_slugs?.length
                  ? registry.service_slugs.join(" · ")
                  : "Não informados"}
              </Detail>
            </dl>
            <p className="text-xs text-muted-foreground">
              DDD indica uma área aproximada; não comprova município nem cobertura exata.
            </p>
          </TabsContent>
          <TabsContent value="contato" className="mt-0 space-y-3">
            <div className="rounded-lg border border-border bg-background/80 p-3 text-sm">
              <h3 className="font-semibold">Telefone do cadastro</h3>
              {!record.demo
                ? <AdminTechnicianContactAccess recordKey={record.key} />
                : <p className="text-muted-foreground">Registro de demonstração.</p>}
            </div>
            {!record.demo && <AdminTechnicianIdentityEditor recordKey={record.key} />}
            <p className="text-xs text-muted-foreground">
              Telefone, e-mail e endereço são dados administrativos completos. A suspensão
              do contato com clientes não altera sua visualização na gestão.
            </p>
          </TabsContent>
          <TabsContent value="historico" className="mt-0 space-y-3">
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
              <h3 className="flex items-center gap-2 font-semibold">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Marcos conhecidos
              </h3>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                <Detail label="Data de cadastro">{formatDate(record.createdAt)}</Detail>
                <Detail label="Entrada no sistema">{formatDate(record.importedAt)}</Detail>
                <Detail label="Última alteração registrada">
                  {formatDate(record.updatedAt ?? registry?.updated_at)}
                </Detail>
                <Detail label="Identificador da ficha">{reference ?? "Não disponível"}</Detail>
              </dl>
            </div>
            <TechnicianAuditHistory record={record} />
          </TabsContent>
        </div>
      </Tabs>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-background px-4 py-3 sm:px-6">
        <SheetClose className="min-h-10 rounded-lg border border-input px-4 text-sm font-semibold hover:bg-muted">
          Fechar ficha
        </SheetClose>
        {!record.demo && !registry?.archived && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Editar cadastro
          </button>
        )}
      </div>
    </SheetContent>
  );
}
