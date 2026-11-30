# EUT — Dashboard de indicações P3 (30/11/2026)

## Objetivo
Substituir o painel legado 2/2 por uma projeção real do programa 3/7/1, com contadores e períodos fornecidos pelo backend.

## Implementação candidata
- PR: #666 — `feat(referrals): P3 — dashboard real 3/7/1 e visitas consentidas`.
- Branch: `feat/eut-referral-dashboard-p3-stack664-20261130`.
- HEAD: `1a8c356309f674d71c5ef3b6f5cce82cf5c8d10e`.
- Base: branch da PR #664; #664 depende da #595.
- Arquivos: `src/components/technician-missions.tsx`, `src/components/technician-missions-share.test.tsx`, `src/routes/convite.$codigo.tsx`, `src/lib/referral-highlights.test.ts`, `src/integrations/supabase/types.ts`, workflow `eut-referral-missions.yml` e migration `20261130143000_eut_referral_dashboard_metrics_20261130.sql`.

## Métricas e regras
- Visitas únicas consentidas (janela de 30 dias), uma por navegador/indicador/dia. Visita não equivale a indicação e não gera benefício.
- Novos técnicos confirmados e associados após o corte temporal; a cada grupo de três, um crédito de sete dias para o indicador.
- Um crédito de 24 horas para cada novo técnico indicado.
- Benefícios exibidos com estado real do ledger: aguardando elegibilidade, agendado, ativo, encerrado ou revogado; exibição de expiração quando existente.
- Link individual disponível para copiar e compartilhar no painel padrão.

## Privacidade e antifraude de métricas
- Evento só é enviado quando `discoveryAnalyticsAllowed()` confirma consentimento de analytics.
- Token UUID aleatório permanece no sessionStorage; banco armazena somente MD5 do token combinado com indicador e dia UTC, impedindo correlação direta entre indicadores/dias.
- Sem IP, user-agent, telefone, e-mail ou conteúdo livre; deduplicação por chave e advisory lock; teto de 10.000 visitas por indicador/dia; retenção de 90 dias com pg_cron condicional.
- RPC pública devolve resposta uniforme para não permitir enumeração de códigos. Tabelas privadas sem SELECT para anon/authenticated.

## Estado e dependências
- PR #666 Draft; CI inicial apontou TS4111 e uso de .catch em PromiseLike, corrigidos no HEAD informado. Conferir os checks do HEAD atual.
- Cadeia de dependências: #595 (reconciliação/backup do histórico) → #664 (ledger P2 3/7/1) → #666 (dashboard P3).
- Nenhuma migration, DDL, cron ou escrita executada no Supabase produtivo. Nenhum preview/deployment/merge.
- Produção permanece V4.2a READY, SHA `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`.

## Próximo passo
Concluir CI do HEAD atual; revisar comentários; manter PRs empilhadas; somente integrar e aplicar migrations após #595 e P2 aprovadas, backup/paridade e rollout/rollback confirmados. Não publicar UI antes do backend correspondente.


## Atualização de HEAD — 30/11/2026
- HEAD atual da PR #666: `ca615b8fd13b4a50bb3a9143c1c2e7461a636f9c` (Draft; base = branch P2 #664).
- Ajuste final: identificador aleatório fica em `localStorage` somente com consentimento analytics; é removido quando analytics não está consentido. Hash diário no backend permanece específico por indicador e data UTC, com teto 10.000/dia e retenção de 90 dias.
- O HEAD anterior `1a8c3563` teve workflow específico P3 aprovado; o HEAD atual ainda aguarda nova CI. Não declarar homologado com base no SHA anterior.


### Resultado CI P3 — HEAD `ca615b8fd13b4a50bb3a9143c1c2e7461a636f9c` (30/11/2026)
- **Todos os checks do HEAD atual passaram.** Workflow específico `EUT technician referral missions` SUCCESS; CI geral (Test + Build) SUCCESS; Auth real + Mailpit + SQL auditado local SUCCESS; build, contratos legais, localização e serviços SUCCESS; queue guardian SUCCESS.
- O primeiro commit da rodada teve falhas TS4111/PromiseLike; foram corrigidas. O HEAD atual é distinto e teve nova execução completa bem-sucedida.
- Supabase Preview ficou SKIPPED por ser uma PR empilhada; consulta Vercel por SHA retornou zero deployments. A PR #666 permanece Draft e não foi integrada.
- Nenhuma migration/DDL/job foi aplicada ao banco produtivo. CI aprovado não significa migration aplicada, preview, QA hospedada ou funcionalidade operacional.


## Resultado final da CI — HEAD `ca615b8fd13b4a50bb3a9143c1c2e7461a636f9c`
- **Todos os workflows associados ao HEAD passaram:** CI geral (Test + Build), workflow P3 (contrato, build, TypeScript, privacidade), Auth local + Mailpit, gates de localização, serviços, legal e queue guardian.
- A consulta Vercel por SHA retornou zero deployments; Supabase Preview foi SKIPPED por se tratar de PR empilhada.
- PR #666 segue Draft, não integrada à main. Nenhum DDL, migration ou cron foi executado no Supabase produtivo.
- Main no checkpoint global: `f0fe805bb2db5e37f1dbf087c97b027a6ed36da4`; produção segue V4.2a READY.
