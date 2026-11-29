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

## Atualização executiva posterior — R5 (29/11/2026)

Este bloco prevalece sobre os checkpoints de produção anteriores deste documento.

- **Production READY atual:** commit `c20a6145e3c93f9004406be08befc14f6c2e2ab3`, deployment `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`. Build READY, aliases oficiais `.com` e `.com.br` atribuídos, `aliasError: null`.
- **Escopo publicado:** PR #477, consentimento explícito para slots patrocinados, cancelamento de consultas em revogação e bloqueio de respostas atrasadas. Somente o componente do slot e o teste de regressão foram transportados sobre o READY #610; sem SQL, RLS ou dados.
- **Rollback imediato:** Production READY anterior #610, deployment `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`, SHA `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`.
- **Smoke público:** Home, `/tecnicos` e `/servicos` responderam HTTP 200. Monitoramento consultado não encontrou erros de runtime nos últimos 30 minutos.
- **#595:** branch reconciliada com main `e6d474a78fc5b81f29776df2b89bbe3cf0399de4`; HEAD `d1edce352cc0201bab4c468080e743dff04c18e9`, 15 commits à frente, zero atrás. CI, P0, OTP local e guardian SUCCESS. Continua Draft por ausência de backup lógico externo restaurável e por `MIGRATIONS_FAILED` na branch Supabase de desenvolvimento. Projeto oficial: `Encontre um Técnico Admin`, ref `pqtzhctvjbfcunmrvxne`, conexão `Encontre1Tecnico`, região `sa-east-1`, PostgreSQL 17.11, plano Free, 86 migrations registradas. Não executar `db push`, `migration repair`, reset ou DDL produtiva.
- **#555:** branch reconciliada com a mesma main; HEAD `5f7f4c73ef22a6e5152ef183b4c44e8e901972ce`, 5 commits à frente, zero atrás. CI, friendly error pages e guardian SUCCESS. Continua Draft, sem sincronização real; faltam OAuth/escopos Google, retenção/corte temporal e piloto idempotente.
- **Conciliação de migrations:** leitura read-only confirmou 86/86 versões registradas no Supabase com arquivo SQL correspondente na branch #595; existem 91 arquivos no total, com exatamente cinco baselines ainda não aplicadas (`20261110000000`, `20261110050000`, `20261111000000`, `20261111000001`, `20261129000000`). Não marcar nem aplicar as cinco até backup restaurável e comparação integral.
- **PRs antigas encerradas como substituídas:** #568, #570, #513, #499 e #479. Não reintroduzir suas árvores antigas; os respectivos comportamentos foram confirmados nas implementações atuais.


## Atualização de produção e V3 — 29/11/2026, 23:00 UTC

- **Main atual:** `5c0ae7c2140291e903c281e7c3afb7d114d1b1cf`.
- **Production READY atual:** PR #477, SHA `c20a6145e3c93f9004406be08befc14f6c2e2ab3`, deployment `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`; aliases .com e .com.br confirmados, sem aliasError.
- **Rollback:** #610, deployment `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`, SHA `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`.
- **lovable-editor:** sincronizada por fast-forward com o SHA de produção #477. Sem execução de fila Lovable.

### V3 / PR #616 — candidata seletiva, ainda não publicada
- Oito arquivos sobre a baseline de produção, limitados a correções de contexto do pedido do cliente e UX/acessibilidade do wizard técnico.
- 19/19 workflows SUCCESS; Codex review sem findings maiores.
- Preview Vercel foi cancelado pelo `Ignored Build Step`; nenhuma configuração foi alterada ou forçada.
- PR #616 não está mergeada nem publicada. Falta homologação autenticada/visual do fluxo privado. Nenhum RPC novo, SQL, RLS, Auth ou dado foi alterado.

### Estado atualizado das dependências
- **#595:** HEAD `e259bce3dc01aab76b2a1d4232721e3c0e73e4a0`, 18 à frente/0 atrás da main, CI + P0 + OTP local SUCCESS. 86/86 migrations remotas têm arquivo correspondente; cinco baselines ainda não aplicadas. Projeto oficial Free, `MIGRATIONS_FAILED`, sem backup externo restaurável/prova de restore. NO-GO para push, repair, reset, DDL ou escrita.
- **#555:** HEAD `a4cd0a52b0b1c57cf8b838ff8cd7bdd95a581b63`, 8 à frente/0 atrás, CI + friendly error pages SUCCESS. Continua Draft; OAuth/escopos, retenção/corte temporal e piloto sintético idempotente pendentes.
- **Catálogo E2.1:** 2/26 serviços ativos; 24/26 pendentes conforme último snapshot read-only. Não declarar ativação concluída.

Nenhuma migração, escrita de dados, alteração de RLS, sincronização real com Sheets ou publicação da PR #616 ocorreu nesta atualização.


## Retomada A1.8 — evidências de homologação e gate produtivo (29/11/2026, 22:58 UTC)

### PR #585 — homologação concluída e integração confirmada

- Estado GitHub: **closed / merged**.
- HEAD homologado: `76a975075f94b1b008c5d14ba78c106c4a33763c`.
- Merge na main: `785c96a338dcd3a08010696f48ec98c797c8c862f`.
- CI geral: [46290467170](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46290467170) — SUCCESS.
- PostgreSQL descartável: [46290467209](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46290467209) — SUCCESS.
- GoTrue/PostgREST + QA autenticada Chromium: [46290467157](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46290467157) — SUCCESS.
- Chromium cobriu 390, 768 e 1440 px com autenticação real do ambiente isolado, CRUD de cliente, prova bilateral, titularidade, logout, concorrência, idempotência, HTTP 409, auditoria e verificações de privacidade. As rotas externas foram bloqueadas no harness.
- Não repetir esse gate sem alteração material nos arquivos ou contratos testados.

### Limite explícito — merge não é ativação A1 em produção

A homologação acima foi executada em infraestrutura descartável/local. Ela não comprova instalação das tabelas/RPCs no Supabase produtivo nem publicação da A1.8.

A inspeção read-only do projeto oficial `pqtzhctvjbfcunmrvxne` encontrou ausência das três tabelas A1 e das RPCs de ficha/prova/finalização consultadas. A função `eut_admin_users_unified_360` instalada possui md5(prosrc) `dcc84f415eb99c8778a696626790fef4`, igual ao baseline versionado v1.2. O hash `26a2cfed75029965b10761ff8a29f8a2` representa o contrato pós-A1.3, não o esperado no banco antes da ativação. Não há divergência de baseline que autorize reescrita da função.

### A1.9 — gates ainda obrigatórios

1. Obter backup externo realmente restaurável, abrangendo os objetos afetados em `auth`, `storage`, schemas públicos, funções, triggers, FKs, policies, grants e RLS; provar a restauração em ambiente isolado.
2. Comparar integralmente os cinco baselines com objetos, assinaturas, defaults, triggers, policies, ACLs e dependências do projeto produtivo.
3. Revalidar o replay e o rollback em ambiente descartável, preservando a ordem de dependências.
4. Somente após esses gates, aprovar o cutover sequencial A1.2 → A1.3 → A1.5 → A1.6, com autorização específica, QA autenticada e release isolada.
5. Manter flags desligadas e não executar `db push`, `migration repair`, reset, DDL ou escrita produtiva enquanto backup, restore, paridade e autorização não estiverem comprovados.

A contagem de migrations permanece: 86/86 versões registradas têm arquivo SQL correspondente na candidata #595; cinco baselines permanecem não aplicadas. A1.8 está homologada e integrada, mas não operacional em produção.

### Coordenação das frentes paralelas

- A main recebeu o checkpoint V3 em `ff300e1102160be77067803887ba34a8ec2e1f53`. As branches #595 e #555 devem incorporar essa documentação por merge de históricos, sem rebase/force-push e sem alterar seus arquivos funcionais.
- #595 continua Draft/NO-GO por backup restaurável e paridade integral; a reconciliação Git não libera migração produtiva.
- #555 continua Draft/desativada; OAuth/escopos Google, retenção/corte temporal, configuração server-only e piloto sintético idempotente permanecem gates. Nenhum contato real foi transferido.
- #616 continua em release isolada sobre Production READY #477. 19/19 workflows e revisão Codex passaram; preview cancelado pelo `Ignored Build Step`; homologação autenticada/visual permanece pendente. Não promover a main inteira nem publicar a candidata sem esse gate.


## Atualização A1.9 — preflight metadata-only e sincronização das candidatas (29/11/2026)

### Preflight A1.9

- A consulta somente leitura mais recente registrou **209/209 METADATA_PASS_ONLY**, sem falhas. Ela verifica catálogo de metadados, existência/RLS, colunas e tipos, índices, ACLs, funções, triggers, policies, defaults, assinaturas, constraints, papéis e funções-base de Auth/crypto; não consulta linhas de negócio nem dados pessoais.
- O inventário confirmou ausência das tabelas A1 previstas (`admin_client_records`, `admin_client_record_commands`, `admin_client_link_proofs`, `admin_client_record_links`) e das RPCs auxiliares correspondentes.
- A função `eut_admin_users_unified_360` segue idêntica ao baseline v1.2, MD5 `dcc84f415eb99c8778a696626790fef4`. O hash pós-A1.3 `26a2cfed75029965b10761ff8a29f8a2` é uma pós-condição futura, não um baseline a ser aplicado agora.
- O preflight metadata-only não comprova backup restaurável, staging integral, política RLS completa nem prova de restauração. O gate produtivo continua **NO-GO**: obter backup externo abrangente e provar restore; comparar os cinco baselines e objetos dependentes; revalidar replay/rollback; só então obter autorização específica para A1.2 → A1.3 → A1.5 → A1.6. Nenhuma migration, repair, DDL ou escrita foi executada.

### Sincronização Git das candidatas

A main no início desta conciliação era `8da70b12e1f320080b36f026814bd87385bef6ef`. As duas branches foram atualizadas por commits de merge com dois pais, sem rebase/force-push e sem alteração de SQL/funcionalidade:

- **#595:** novo HEAD `c143eed25b00d1a3847bc9552f3b5f873fa47f94`; 19 commits à frente / 0 atrás da main. Guardian SUCCESS; CI, P0 e OTP local iniciados novamente e ainda em execução no primeiro check.
- **#555:** novo HEAD `e44b076d142c9a618cf5bf510b2f09292338496e`; 9 commits à frente / 0 atrás da main. Guardian e friendly error pages SUCCESS; CI em execução no primeiro check.
- Ambas permanecem Draft. A atualização documental não remove os gates: #595 aguarda backup/restore e paridade integral; #555 aguarda OAuth/escopos, retenção/corte temporal e piloto sintético idempotente. Nenhum token foi criado e nenhum contato real foi transferido.
- A PR #616 permanece isolada sobre o Production READY #477, sem merge/publicação; 19/19 workflows e Codex review passaram, mas o preview foi cancelado por `Ignored Build Step` e a homologação autenticada/visual ainda falta.

### Contagem de trabalho — não misturar níveis de planejamento

Para o ciclo específico A1.8/triagem/Admin 360°, quatro frentes imediatas permanecem: (1) ativação segura A1.9; (2) H4C/Sheets; (3) homologação visual autenticada e ajustes residuais do shell já publicado; (4) consolidação funcional Admin 360° e QA/publicação seletiva. A1.8 e triagem H4B não devem ser reimplementadas.

A contagem de sete rodadas principais do checkpoint de crescimento (P2, P3, E2, E3, E4, P4 e continuidade R1) pertence ao roadmap maior e não deve ser somada às quatro frentes imediatas nem tratada como duplicação desta ordem.


## Sincronização final após a conciliação documental (29/11/2026, 23:09 UTC)

- A main recebeu três adendos documentais posteriores ao checkpoint `8da70b12e1f320080b36f026814bd87385bef6ef`: correção do shell Admin 360, atualização histórica H4B da triagem e preflight A1.9/coordenação.
- **#595:** merge de sincronização `23d007390155721b381abfab658b6daa6563bc86`, preservando os 98+ linhas adicionais do roteiro da candidata e acrescentando a correção de shell da main. Comparação no instante do merge: 20 à frente / 0 atrás. Guardian SUCCESS; CI, P0 e OTP local seguem em execução nos runs `46321671072`, `46321671063` e `46321671081`.
- **#555:** merge de sincronização `c957b4b43f2c4fe8926bc253f59fc4442784b821`; 10 à frente / 0 atrás. Guardian SUCCESS (`46321671444`). O último CI/friendly error pages verde é o HEAD anterior; o último merge foi documental e não mudou o adaptador, Apps Script ou servidor.
- As branches continuam Draft e não foram integradas à main. #595 permanece NO-GO para cutover sem backup/restore e paridade; #555 permanece desativada sem OAuth, retenção/corte temporal e piloto sintético.
- A sincronização preservou a linha de código, os arquivos funcionais e os históricos das duas candidatas. O próximo avanço deve aguardar os gates que foram disparados, não repetir a conciliação Git.
- A triagem H4B e o shell AdminShell foram confirmados na Production READY #477 por inspeção de código. A triagem pública permanece sem necessidade de reconstrução; a homologação visual autenticada do Admin 360 continua pendente.
