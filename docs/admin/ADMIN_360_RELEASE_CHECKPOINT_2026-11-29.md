# Encontre um Técnico — checkpoint Admin 360
## 29/11/2026

Este documento registra o estado verificável das entregas administrativas e das dependências de ativação. **Merge, publicação e ativação de banco são estados diferentes.**

## Produção vigente

- Domínio principal: https://www.encontreumtecnico.com.br
- Production READY: `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`
- Commit publicado: `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`
- Branch de release: `release/eut-prod-baseline-lp2-20261129`
- READY anterior / rollback: `dpl_2QQcxAZwmfa4fZ4Xomqui91tzVWq`
- A publicação mais recente foi criada manualmente sobre o READY anterior. A configuração do projeto mantém o deploy Git automático desabilitado.

## Entregas publicadas

### Shell administrativo independente

- PR #605 integrada à `main`: `8ce4d679696b5bae288fbb5f7a060a93567cf4c6`.
- PR #606 transportou seletivamente o shell para a linha de produção.
- O READY posterior `dpl_2QQcxAZwmfa4fZ4Xomqui91tzVWq` foi inspecionado e confirmou a presença do shell, da rota administrativa isolada e da preservação do baseline LP2.

Capacidades entregues: topbar administrativa, identidade e avatar do usuário autenticado, link para o site, logout, breadcrumbs, shell separado da navegação pública e preservação dos módulos existentes.

### Drawer administrativo mobile

- PR #609 integrada à `main`: `559d2f4336b19a0a12f1eb8f581b92f930536737`.
- PR #610 transportou os cinco arquivos necessários sobre o READY `9e7e89afa4e4c4f820bf11f7c06713cb5b54442f`.
- Deployment Production READY: `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`.
- Rollback preservado: `dpl_2QQcxAZwmfa4fZ4Xomqui91tzVWq`.
- PR #611 foi encerrada como duplicada após comparação dos cinco blobs: todos eram idênticos aos arquivos já publicados pela PR #610.

Comportamentos implementados e cobertos por testes:

- Drawer lateral com backdrop.
- Fechamento por Escape, backdrop e seleção de módulo.
- Foco inicial, contenção de Tab/Shift+Tab e retorno de foco.
- Bloqueio e restauração da rolagem de fundo.
- Fechamento e transferência de foco ao entrar no breakpoint desktop.
- Busca global em camada superior ao drawer.
- Sidebar desktop com rolagem interna.

Os gates de CI e de controle administrativo da candidata foram aprovados. A verificação de runtime após o deploy não encontrou erros ou falhas fatais na janela consultada. A inspeção visual autenticada manual não foi possível pelo preview protegido por SSO; não deve ser registrada como concluída.

## A1.8 — gestão de clientes: não ativada em produção

- PR #585 está integrada à `main`, merge `785c96a338dcd3a08010696f48ec98c797c8c862f`.
- Os artefatos centrais da implementação A1.8 e a proposta SQL ainda não estão presentes na árvore do Production READY vigente.
- As variáveis de ativação `EUT_ADMIN_CLIENTS` não estão configuradas no projeto Vercel.
- Portanto, a A1.8 não pode ser declarada operacional em produção.

A PR #595 permanece em Draft para concluir o histórico de migrations e baselines SQL. A base histórica registrada era `9ccaa66ea4b649a8a978e070fde532f3deab74e4`, mas a branch já foi reconciliada por merge de dois pais com a `main` vigente `79d2e8cab2e987570bb3c1ea484dae34065b8622` (HEAD `a2aa03753fc29e1782fedd7f3bb0af75fc519efd`, 15 commits à frente e zero atrás). CI, P0 e OTP local passaram; não há pendência de alinhamento Git.

**Bloqueio de segurança:** projeto oficial Supabase `Encontre um Técnico Admin`, ref `pqtzhctvjbfcunmrvxne`, conexão `Encontre1Tecnico`, região `sa-east-1`, PostgreSQL 17.11; organização no plano Free. A leitura atual confirmou 86 migrations registradas e a branch de desenvolvimento `main` em `MIGRATIONS_FAILED`. Não foi comprovado backup lógico externo restaurável nem teste de restauração. O pacote alcança objetos de `auth`, `storage`, funções, triggers, FKs e RLS; dump parcial de `public` não basta. Não executar `db push`, `migration repair`, reset de branch, DDL, escrita ou ativação produtiva.

## Google Sheets / CRM — ativação pendente

- PR #555 permanece em Draft.
- O adapter e o procedimento de pull idempotente estão preparados, mas não estão ativados.
- A planilha privada possui abas operacionais, mas o backend ainda depende da configuração do Apps Script, do token de pull e do corte temporal aprovado.
- A listagem de nomes de variáveis do projeto Vercel não encontrou variáveis `EUT_CRM`, `SHEETS` ou `GOOGLE` necessárias à integração.

Variáveis documentadas pela implementação incluem `EUT_CRM_SHEETS_PULL_TOKEN`, `EUT_CRM_SHEETS_MIN_CREATED_AT` e `EUT_CRM_SHEETS_PULL_ENABLED`; o Apps Script também exige suas propriedades de configuração. Nenhum token foi criado, exposto ou ativado nesta rodada.

O Supabase permanece como fonte primária de verdade; o Sheets é uma projeção operacional complementar. Não ativar sincronização até concluir credenciais, retenção/aviso, corte temporal e teste sintético idempotente.

## Limites preservados nesta execução

- Nenhuma migração SQL ou alteração de RLS.
- Nenhuma alteração de autenticação, roles ou dados reais.
- Nenhuma mudança de cobrança, DNS ou regras comerciais.
- Nenhuma alteração na triagem pública, CRM ou modalidades de atendimento.
- Nenhuma alteração de conteúdo ou layout do baseline LP2.
- Nenhuma execução da fila Lovable.

## Próximas ações objetivas

1. Obter um backup lógico externo restaurável do projeto `pqtzhctvjbfcunmrvxne` e documentar restauração/rollback; confirmar que o backup cobre `auth`, `storage`, funções, triggers, FKs e RLS.
2. Comparar integralmente os cinco baselines com os objetos produtivos e revalidar o replay em banco descartável; a reconciliação Git da #595 já está concluída.
3. Só então planejar a ativação A1.8, com diff de DDL, dependências, autorização de execução e QA autenticado isolado.
4. Configurar o Apps Script e o token de pull em canais seguros; aprovar retenção e corte temporal; testar sincronização sintética e idempotente.
5. Confirmar persistência, painel administrativo e sincronização com a planilha antes de declarar a integração operacional.

## Regra de status

Cada entrega deve ser classificada separadamente como planejada, implementada, validada, integrada, publicada ou bloqueada. A presença de código na `main` não comprova publicação; um deployment READY não comprova migração de banco nem ativação de integração.


## Atualização de conciliação — 29/11/2026, 22:05 UTC

- **Main vigente:** `79d2e8cab2e987570bb3c1ea484dae34065b8622`.
- **PR #595:** a comparação atual entre `main` e `chore/eut-migration-replay-reconcile-v2-20261129` confirma 15 commits à frente e zero atrás; HEAD `a2aa03753fc29e1782fedd7f3bb0af75fc519efd`. O conteúdo da branch já está alinhado ao HEAD atual da main, apesar do `base_sha` histórico exibido no snapshot da PR. O bloqueio de integração Git foi resolvido.
- **Gate de segurança da #595 permanece NO-GO:** não foi comprovado backup restaurável completo nem teste de restauração. O pacote alcança objetos de `auth`, `storage`, funções, triggers, FKs e RLS; dump parcial de `public` não basta. Não executar `db push`, `migration repair`, DDL, escrita ou ativação produtiva.
- **PR #555 / Google Sheets:** a comparação atual confirma 5 commits à frente e zero atrás da main. Continua Draft e sem sincronização. A planilha privada existente foi conferida somente por metadados/cabeçalhos; não criar outra planilha nem token na conversa. Faltam autorização dos escopos Apps Script, revisão de retenção/corte temporal, configuração segura e teste sintético idempotente.
- **Produção vigente permanece:** READY `16ef61b4a1ed65bc8520243b33bc9645d2dd748f` / `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`; rollback `9e7e89afa4e4c4f820bf11f7c06713cb5b54442f` / `dpl_2QQcxAZwmfa4fZ4Xomqui91tzVWq`. Nenhuma migration ou alteração de dados produtivos foi executada nesta conciliação.
