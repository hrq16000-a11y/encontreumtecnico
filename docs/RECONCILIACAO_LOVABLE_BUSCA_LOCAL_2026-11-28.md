# Reconciliação Lovable/GitHub — busca perto de mim (28/11/2026)

## Proveniência e controle de versão
- main: 235e02a93380a3af2164399782ccca5dd744ef27 (6 commits exclusivos, incluindo R7/R8);
- lovable-sync: dd2836b1c950b9461b9ac746ba4ef9a075f589ed (10 commits exclusivos, incluindo busca contextual);
- ancestral comum: 92380df35a7a42008369a4f7723275c116677cd2.
- backups remotos: backup/main-before-lovable-reconciliation-20261128-235e02a e backup/lovable-sync-20261128-dd2836b.
- Merge normal de dois pais, sem force-push, reset, squash ou rebase. Conflitos no funil, testes do funil e contexto: preservar os escopos R7/R8, reabrir os rascunhos da mesma chave e manter atribuição por origem sem parâmetros.
- GitHub é a fonte única. Não produzir alterações simultâneas na branch main na Lovable e no GitHub. Antes de aceitar rascunho, conferir SHA/base, reconciliar branch de sincronização, testar e sincronizar a prévia. Não dispensar um backup sem comparação; não redefinir main. Lovable para prévia e intervenções pequenas, sem Max mode.

## Direção e contrato de busca
- Público: cliente com problema técnico local. Identidade existente, fotografia e CTA principal preservados. Direção: simples, próxima, confiável.
- Home: um campo pesquisável de serviço/especialidade ativo e botão Encontrar agora. Cidade/UF visível e editável em painel recolhido; catálogo municipal existente, sem novo serviço de catálogo. Texto desconhecido ou ambíguo exige confirmação; preservar parâmetros e aliases existentes.
- Diretório: um seletor compacto de serviço/especialidade; localização e filtros avançados acessíveis sem multiplicar inputs na primeira dobra. Seleção da cidade e UF é o fluxo normal; pesquisa nacional é escolha explícita. Acesso direto ao diretório sem uma referência válida continua disponível, identificado como nacional.
- A referência explícita da URL ou do usuário tem precedência; referência de sessão corrigível em seguida; IP geolocalizado de forma aproximada pelo servidor Vercel (cidade/UF) somente quando disponível. Na chegada direta ao diretório, validar a sugestão com catálogo IBGE antes de aplicá-la. VPN, CGNAT, IP/operadora ou DDD não provam município ou endereço; não coletar identificadores de operadora nem inferir bairro.
- GPS é último recurso, acionado exclusivamente pelo visitante no painel de correção (autoIfGranted=false); informar consulta externa existente BigDataCloud, que recebe coordenadas/IP para resolver o município. Sem persistência de coordenadas no portal nem envio a analytics; não solicitar GPS na abertura. Bairro permanece manual.
- Se não há cidade/UF na home, solicitar correção no próprio painel antes de navegar. Cidade-base, municípios explicitamente atendidos e cobertura estadual declarada compõem a seção local. Não confundir outro município do mesmo estado ou outro estado com proximidade. Alternativas não locais ficam em detalhes recolhidos, rotuladas, sem promessa de cobertura. Nenhum raio físico fingido; distância exige dados que comprovem geometria e consentimento.
- Não alterar Supabase/RLS, dados, pagamentos, autenticação, CRM ou perfis em consequência desta rodada. PRs administrativos em andamento permanecem independentes.
- Publicação: confirmar CI, preview, SHA e QA HTTP; preservar deploy saudável para rollback. Não confundir commit sincronizado com deploy em produção.

## Critérios de aceitação
1. Curitiba/PR: Curitiba e cobertura declarada primeiro; Salvador/BA só em alternativas explicitamente abertas, ou se houver cobertura efetivamente declarada.
2. Seleção manual prevalece sobre IP; sem IP, cidade/UF manual e GPS opcional somente por clique.
3. Catálogo indisponível não simula resultados: busca manual permanece disponível; estados vazios acionam ajuda contextual.
4. Nenhum telefone privado, endereço residencial, IP bruto ou coordenada em logs, URL, analytics ou dados de descoberta.
5. Verificar teclado, seleção única, mobile 390px e desktop 1440px; CI e publicação rastreáveis pelo SHA.

## Reabertura controlada — sincronização pós-Pilar 1 (29/11/2026)

### R1/3 — baseline, merge real simulado e resoluções documentais

- `main` verificada: `0ef26297fcde1461da0a617f5c273c9cc512bad7` (R25.4A). Produção verificada no domínio oficial: `ce86cf462ee5a3bff69336c58235069d5cd91179`, branch `release/eut-h5g-accessibility-20261129`, READY `dpl_H2ZKBWy2YxBVWbvWN2g2oyNLRKkF`; os quatro aliases .com/.com.br continuam vinculados à mesma release H5G. Ancestral comum `5edef5811c150869765bc0817472a2a65dced77d`. GitHub compare: 241 commits exclusivos da main e 127 exclusivos da produção, divergência real.
- Recuperados em clone isolado os três snapshots por SHA após falha de objeto em clone antigo. `git merge-tree --write-tree --merge-base=source-ancestor source-main source-production` retornou status 1 (conflitos), árvore temporária `19ecba5ccb226fafa0f90cc197e65f6b1a819506`; **não é uma árvore publicável**. Contagem completa por git diff: 354 arquivos alterados na main desde ancestral, 298 na produção, 229 em comum, 46 com conteúdo divergente nas duas pontas, 423 na união, 240 distintos entre ponta main e ponta release. 36 arquivos exigem resolução manual; não confundir overlap com conflito. Verificação dos caminhos próprios e assets de LP2/LP3/LP4 e diretório `supabase/`: nenhuma diferença entre snapshots; nenhuma migração ou alteração de banco em execução. As evidências não provam compatibilidade de todo o código com o schema hospedado.
- Branch isolada `reconcile/eut-main-production-lovable-20261129` baseada na main exata. R1 prepara quatro resoluções documentais sem merge de runtime: manter integralmente o contrato Pilar 1 da main (superconjunto de todas as linhas da release e evidências finais 17/17); consolidar AGENTS com as regras de localização automática da produção e governança Admin 360 da main; preservar o encerramento R8/LP4 da produção; manter histórico detalhado da gestão técnica da produção e acrescentar o roteiro executivo mais recente da main. O contrato universal posterior prevalece sobre a regra histórica de GPS somente por clique: acesso automático somente com permissão vigente, caso contrário clique/autorização; CEP/bairro validados e ajuda explícita, não popup por timer. Nenhuma alteração em páginas, LPs, funções, migrations, dependências, gates ou lógica comercial na R1.

### Arquivos com conflito por área (36)

**CI e scripts — 3**

- `.github/workflows/eut-regional-hint.yml`
- `scripts/eut-browser-smoke.cjs`
- `scripts/submit-indexnow.test.mjs`

**Documentação — 4**

- `AGENTS.md`
- `docs/CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md`
- `docs/LP4_HOME_EXPERIMENTAL.md`
- `docs/admin/CONTRATO_GESTAO_UNIFICADA_TECNICOS_2026-11-14.md`

**Admin/CRM — 8**

- `src/components/admin-accounts-bulk.test.tsx`
- `src/components/admin-accounts-manager.tsx`
- `src/components/admin-member-invites.tsx`
- `src/components/admin-message-queue.tsx`
- `src/components/admin-technician-record-editor.tsx`
- `src/components/admin-users-hub-retry.test.tsx`
- `src/components/admin-users-hub.tsx`
- `src/lib/admin-users-hub.test.ts`

**Busca/triagem/Home — 20**

- `src/components/assistance-funnel.test.tsx`
- `src/components/assistance-funnel.tsx`
- `src/components/free-search-help.test.tsx`
- `src/components/free-search-help.tsx`
- `src/components/manual-search-gps.tsx`
- `src/components/problem-assistant.tsx`
- `src/components/search-municipality-choice.tsx`
- `src/components/ui/searchable-choice.tsx`
- `src/lib/home-premium-search-r4.test.ts`
- `src/lib/home-visual-preservation.test.ts`
- `src/lib/neighborhood-sources.test.ts`
- `src/lib/problem-triage.functions.ts`
- `src/lib/technician-city-coverage-search.test.ts`
- `src/lib/technician-proximity-ranking.test.ts`
- `src/lib/technician-registration-wizard.test.ts`
- `src/lib/technician-search-compact-ui.test.ts`
- `src/lib/technicians.functions.test.ts`
- `src/lib/technicians.functions.ts`
- `src/routes/index.tsx`
- `src/routes/tecnicos.index.tsx`

**Tipos Supabase — 1**

- `src/integrations/supabase/types.ts`

### Próximas rodadas e condições de GO

- **R2/3 — integração isolada:** confirmar novamente os HEADs reais antes de qualquer merge normal. Partir da branch checkpoint, integrar a release por merge de dois pais, resolver 32 conflitos não documentais por contrato (8 Admin/CRM, 20 busca/funil/Home, 3 CI/scripts e 1 tipos Supabase), reaplicar as quatro resoluções documentadas; confrontar ambos os lados e os testes, sem escolher globalmente ours/theirs. Preservar edição admin e regras de segurança de main, comportamento público H5G, localização CEP/bairro, SSR/SEO e LPs por paridade de blob; nenhum bypass em gate. Tipagem não implica SQL aplicado. Rever dependências de backend e flags; alterações que exijam migrations ou ativação produtiva aguardam autorização e procedimento específico, e não devem ser publicadas por esta sincronização. Em caso de novos conflitos concorrentes, proteger ambos os SHAs e atualizar a base sem force push. Não promover a main divergente.
- **R3/3 — homologação e sincronização:** gates direcionados e CI integral da candidata + build; smoke de 390/768/1440 e privacidade; checar compatibilidade das frentes administrativas com o backend hospedado sem gravar dados; merge somente quando seguro (sem substituir história), verificar relação com a release de produção. Lovable: exclusivamente leitura/preview/sincronização Git, nenhuma fila, geração, Max Mode ou consumo de créditos; na consulta anterior o conector retornou Internal error e o navegador não tinha sessão, portanto paridade Lovable **não confirmada**. Requer conexão funcional e comprovação do commit exato antes de declarar sincronizado. Não fazer redeploy somente para igualar SHAs se runtime já idêntico; se candidata alterar runtime, publicar uma única release somente após gates/compatibilidade e rollback confirmados. Não bloquear o portal atual por essa reconciliação.

**Status:** R1 documental preparada; R2/R3 pendentes. Pilar 1 continua publicado e tecnicamente homologado; nenhuma publicação adicional nesta rodada. O trabalho de Admin 360, CRM, SEO e demais PRs deve continuar protegido; não promover mudanças planejadas como implementadas.

### R2 — checkpoint parcial da camada pública (29/11/2026)

**Estado: integração em andamento, NO-GO para produção.** Base revisada: main `f9b7b8238da7d7f2d812d491f033c72f7ca6d7af` (referências competitivas), checkpoint `0e2487310372102c9db8c48c29c4fd189e9031f9` e produção H5G `ce86cf462ee5a3bff69336c58235069d5cd91179`. Preservar main e produção separadas até o merge completo.

- 54 arquivos da camada pública reconciliados em worktree isolada (sem alterações no Admin/CRM, Supabase, migrações ou LPs congeladas). Home oficial, busca, município/UF/CEP, cobertura, ranking anterior à paginação, handoff, funil e teclado virtual mantêm a implementação H5G; alterações não conflitantes de main continuam na base. O teste mais recente de seleção de serviços e foco do cadastro técnico permanece da main. A política de privacidade acompanha a consulta opcional por CEP. Nenhuma alteração comercial nova.
- 9 arquivos de CI/smoke públicos ajustados aos componentes e seletores reconciliados; scripts com sintaxe validada por `node --check`. Os smokes de navegador e o build ainda não foram executados nesta candidata.
- 34 suítes Vitest, 267 testes aprovados na worktree isolada, cobrindo a camada pública, cadastro e SEO/SSR; o ambiente não dispõe do Bun, então a chamada interna específica `bunx vitest` foi encaminhada ao mesmo Vitest local via wrapper temporário, fora do repositório. A execução direta das 8 suítes SEO também registrou 71 testes aprovados. TypeScript `tsc --noEmit --pretty false` passou.
- Pendentes: 8 arquivos conflitantes Admin/CRM (identidade exata, segurança de operações, contas, convites, mensagens, editores e testes), 1 arquivo de tipos Supabase, demais diferenças não conflitantes da release ainda não incorporadas nesta etapa, merge de dois pais preservando a história, CI integral, build, QA de viewport e prova de paridade/publicação com Lovable. Não executar migração ou escrita no banco. Não suprimir testes para resolver conflitos.
- As quatro referências competitivas foram documentadas na respectiva main de EUT, Encontre um Profissional, Preciso de um Profissional e Preciso de um; veja `docs/CONTRATO_REFERENCIAS_COMPETITIVAS.md`. São metas de evolução, sem promessa de funcionalidades implantadas.

A branch de reconciliação é um checkpoint de trabalho e **não** uma release homologada. Não promovê-la à main nem ao domínio oficial até a conclusão de R2/R3.

### R2 — integração técnica completa na branch de reconciliação (29/11/2026)

- Referências reconfirmadas antes da edição: main `f9b7b8238da7d7f2d812d491f033c72f7ca6d7af`, checkpoint público `ca11e0212902cfd563220c57650b87ad4121e7b8`, última produção READY `ce86cf462ee5a3bff69336c58235069d5cd91179` (Vercel `dpl_H2ZKBWy2YxBVWbvWN2g2oyNLRKkF`). Candidato integra ambos os pais por merge, sem rebase/force push.
- A comparação desde o ancestral comum, após o checkpoint público, deixou 16 arquivos em conflito textual, dos quais 8 administrativos, 1 de tipagem e 7 documentais/CI/teste de cadastro. Todos foram resolvidos; não há marcadores de conflito no código. Foram incorporadas as diferenças não conflitantes restantes da release pelo merge de árvore.
- Admin: manteve-se a implementação publicada de identidade exata (conta UUID, portal, registro técnico e acervo), filtros/cursor/ordenação, releitura e proteção contra edição de importados sem vínculo; modal de novo técnico e convite restrito ao papel cliente. O contrato mais recente da main de ficha manual/cliente vinculado foi integrado em `src/components/admin-users-hub.tsx` com `AdminClientRecordDialog`, `manualClientId`, `linkedClientRecord`, guarda `ADMIN_CLIENT_RECORDS_ENABLED` e revisão de resposta do servidor. Não ativar flag, não presumir RPC implantada e não associar identidades por semelhança. A caixa de entrada preserva a atualização manual exata da main antes de desbloquear ações incertas. Convites conciliam releitura exata e limpeza de dados antigos em falha/refresh.
- Tipos Supabase: preservada a versão de main, que engloba os campos públicos da release e a tipagem expandida das tabelas/RPCs. A assinatura `technicians.Insert.public_slug` permanece a da main. A tipagem não comprova disponibilidade de uma função no servidor. Nenhum SQL, migration, RLS, escrita no banco ou alteração de flag foi executado.
- Validação isolada: 21 suítes administrativas, 140 testes aprovados; suite da central após inclusão de 2 regressões de coexistência (flag desligada, edição por UUID de ficha com retorno à consulta, gestão de conta exata), 17/17 aprovados (142 testes distintos no conjunto direcionado). TypeScript passou sem erros. As LPs congeladas, seus componentes e migrações permaneceram intactos em relação a ambos os pais. Os 267 testes da etapa pública continuam registrados no checkpoint anterior; não foram repetidos nesta micro-rodada.
- **Status R2: integração concluída na branch candidata, sem promoção.** R3 deve homologar a árvore completa, build/CI, QA autenticado em ambiente isolado, responsividade 390/768/1440, compatibilidade do backend/funções atuais e paridade do Lovable. Verificar autonomamente qualquer alteração concorrente nos SHAs/aliases antes da publicação. A candidata permanece NO-GO para domínio oficial até os gates e a situação da flag de clientes ficarem comprovados. Não publicar uma branch cuja compatibilidade dependa de migrations não verificadas.

### R3 — gates integrados e atualização concorrente (29/11/2026)

- Contrato permanente de identidade multissetorial, equidade cadastral e indicações 3/7/1 registrado na main `a3c018b57eddd729106e8ef1197d44cef5848a8a`. Consultar `docs/CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md`; não declarar nova recompensa (nem feedback público) ativa. O novo escopo de programa de indicação será executado separadamente, sem alterar a regra de produção por simples texto.
- A homologação integral de R2 detectou uma falha na suíte do pedido de cliente (seletor antigo e falta de invalidação do destinatário na correção manual). Corrigidos município/UF e descarte de técnico anterior e bairro incompatível, revogação de consentimento e busca por UF real na seleção de destinatário. 25 testes focados passaram. A primeira suíte integral corrigida passou 230/230 arquivos e 1288/1288 testes.
- Durante R3, a publicação concorrente #591 avançou Production READY para `02733bf286a66a65266c50557599159eb5681bc3`, deployment `dpl_CVyvsVtnjjm6uWkfhzN2D5T6qDWn`. Incorporados 14 arquivos da release, incluindo expansão técnica e divulgação de perfil/convite (merge sem perder cadastro, exclusão de ficha ou acessibilidade da main), com documentos anteriores preservados como histórico P1. Nenhum arquivo das LPs congeladas ou migrations foi alterado em relação à nova produção.
- Na árvore reconciliada mais recente: **232/232 suítes, 1303/1303 testes Vitest**, build Vite/Nitro e TypeScript passaram. Dependências locais já disponíveis e wrapper temporário da chamada isolada Bun/Vitest; CI oficial permanece pendente para lockfile real e todos os workflows. Revisado o script R18 para a localidade unificada e fixture municipal sintética, sem remover guardas de navegação/foco/privacidade; sintaxe Node validada, execução de Chromium pendente porque o executável nesta máquina não está instalado. Não declarar QA visual 390/768/1440 concluído neste SHA.
- Consulta somente de metadados no Supabase dedicado `pqtzhctvjbfcunmrvxne`: 9 das 11 RPCs-alvo encontradas (usuários unificados, registry, conhecimento/preço read/write, dashboard e convite/destaque). As duas `eut_admin_client_record_get` e `eut_admin_client_record_command` **não existem**; não liberar flag de cadastro administrativo manual de cliente. A listagem Vercel sem descriptografia não apresentou a flag `VITE_EUT_ADMIN_CLIENT_RECORDS_ENABLED` nas variáveis visíveis, o que não comprova hidden envs; manter fallback e exigir prova de configuração antes do lançamento. Não houve escrita, migração, chamadas de mutação nem dados pessoais de produção.
- Lovable continua sem paridade confirmada: listagem de workspaces retornou Internal error. Nenhum crédito, fila ou geração. Próximo gate: PR candidata para CI e QA sintética autenticada/viewport; reconsultar produção e main antes de aplicar merge e eventual publicação. **R3 continua NO-GO** até todos os gates, pois a versão publicada avançou e testes locais não comprovam homologação autenticada nem Lovable. Preservar a produção READY de #591.

### R3 — homologação concluída e integração na main (29/11/2026)

- Candidata `3ec7bf613214c76d901994a7a736991474e98906`: **41/41 workflows GitHub Actions aprovados**, incluindo [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46302191458), [R18/R8 browser QA](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46302191597), [viewport/teclado virtual](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46302191384), [autenticação/RPC/RLS isolado](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46302191536). Logs Chromium comprovam R18/R8 PASS em 390/768/1440: contexto, rascunhos escopados, consentimento não presumido, privacidade, município unificado, foco/teclado/Escape, scroll e reduced motion; nenhuma submissão real. Artefato de viewport 15326213536. Testes locais anteriores: 232 suítes / 1303 testes, build e TypeScript aprovados.
- [PR #592](https://github.com/hrq16000-a11y/encontreumtecnico/pull/592) integrada por merge normal `7d2ba8e21497d4711d99244ecfaaee76fa73f127`. Comparação candidata → main imediatamente após merge: 1 commit à frente, 0 atrás, **0 arquivos diferentes**. Ambas as histórias preservadas; #591 (produção READY `02733bf286a66a65266c50557599159eb5681bc3`) é ancestral da candidata. Sem push forçado, mudança de LP congelada, dependência, migração aplicada ou auto-deploy.
- Metadados Supabase dedicado, sem consultar dados pessoais: RPCs existentes de usuários/registro, convites/admin, conhecimento/preço, publicação/remoção própria, cobertura e solicitação direta. Oito RPCs da ficha/vínculo do cliente ainda ausentes; `VITE_EUT_ADMIN_CLIENT_RECORDS_ENABLED` e `VITE_EUT_CLIENT_LINK_PROOFS_ENABLED` devem permanecer desativadas. Não aparecem na listagem Vercel de nomes de env disponíveis; não presumir ausência de outras fontes de configuração. Dois RPCs de condições operacionais ausentes já no #591, com fallback bloqueando gravação. Nenhuma escrita ou DDL.
- **GO integração de código; release ainda não promovida.** A produção verificada após merge continua READY no #591, `dpl_CVyvsVtnjjm6uWkfhzN2D5T6qDWn`. Antes de publicação, comprovar configuração efetiva das flags e smoke HTTP da candidata; preservar rollback. Lovable continua indisponível (Internal error no conector e página pública sem sessão); não confundir a main reconciliada com confirmação do editor. Nenhum crédito consumido ou fila executada. Nova campanha 3/7/1 permanece documental, escopo separado.

### R3 — release protegida e smoke HTTP (29/11/2026)

- Primeiro pedido de preview do SHA candidato (deployment `dpl_Bd7G43nkpBP3VtwP3z8LX31jwS5Y`) foi CANCELED pela regra de Ignored Build Step (“release:”/“[publish]”). Não alterar a regra. Criado commit de release sem alteração funcional, `f550f93c11e5604923bba260c40a406fd4c0fe70`, em `release/eut-r3-reconciliation-20261129`. Compare contra SHA homologado: só este documento difere. Main incorpora homologação no commit `2a780e7ce74996b25370d63768c21393be27b01a`.
- Preview Vercel **READY** `dpl_Hs6E2WiPFtJ3pQ4hBTHkAsTURuiu` (target preview, protegido por SSO do projeto). URL `https://encontreumtecnico-8hub5n830-msolus.vercel.app`. Smoke HTTP com acesso autorizado: 200 em `/`, `/tecnicos`, `/lp2`, `/lp3`, `/lp4`, `/sitemap.xml`, `/sitemaps/base.xml`, `/robots.txt`, `/admin`, `/area-tecnico`, `/area-cliente`; 404 real na rota inexistente. Canonical oficial em home/diretório/LPs, LP3 index/follow e no sitemap; LP4 noindex/follow fora do sitemap; áreas privadas noindex/nofollow. QA read-only, sem criação de pedido ou usuário.
- Inspeção do JavaScript compilado da prévia: ambiente público aponta para o projeto Supabase dedicado; ambos os acessos a `VITE_EUT_ADMIN_CLIENT_RECORDS_ENABLED` e `VITE_EUT_CLIENT_LINK_PROOFS_ENABLED` consultam objetos de env compilados sem as propriedades (sem spread); ambos resultam false. Evidência exclusivamente da prévia; valores de credenciais nunca registrados. A listagem de configuração Vercel não permite verificar todas as variáveis privadas de produção; promoção de artefato preview não substitui validação de ambiente produtivo. Não alterar envs, banco ou configuração de publicação incidentalmente. Domínio oficial continua `02733bf286a66a65266c50557599159eb5681bc3` READY `dpl_CVyvsVtnjjm6uWkfhzN2D5T6qDWn`; nenhum alias promovido.
- Lacuna de posicionamento observada no SSR da prévia: títulos/descriptions de home e diretório ainda citam predominantemente CFTV/informática/redes; tratar em micro-rodada de SEO/autoria multissetorial sem tocar LP2/LP3/LP4. Não confundir o contrato multissetorial e o catálogo ampliado com atualização integral de metadados. O próximo avanço seguro é validar o ambiente efetivo de produção e sincronizar o editor Lovable quando autenticação estiver disponível; publicação produtiva e campanha 3/7/1 ainda não concluídas.

### R3 — atualização concorrente #593 (29/11/2026)

- A publicação paralela de navegação dos painéis do cliente e prestador avançou o domínio oficial para Production READY `0529e0340a362a059331c9f3624e439976612644`, deployment `dpl_6H2RoUsTFPujhZAVKC1pnMdmav43` ([PR #593](https://github.com/hrq16000-a11y/encontreumtecnico/pull/593)), sobre a release #591. A main `c01c4b24393147f39b299d73558c44ead138670f` já contém a R3 #592; não republicar sua prévia desatualizada. Comparação #591 → #593: nove arquivos, sem novas migrations.
- Simulação de merge com base #591 encontrou apenas dois conflitos: AGENTS e área do cliente. Preservado contrato canônico de equidade/indicações e adicionada a norma de navegação #593. Preservados os quatro destinos do cliente e nove do prestador, com recuperação do rascunho, correção município/UF e descarte do destinatário incompatível. O componente de aceite de vínculo de cliente permanece no painel Minha conta oficial, condicionado a flag desativada, papel único e e-mail confirmado; não introduz funcionalidade nas LPs congeladas. Nenhuma alteração em SQL, pagamentos, backend ou configuração Vercel. Próximo gate: PR pequena de integração de ambas as histórias, sem deploy antes de aprovação e verificação da produção corrente.
- Testes direcionados da interseção: 6 suítes/44 testes aprovados, incluindo navegação, identidade/vínculo, wizard, picker de técnicos, cadastro e autosserviço. Não repetir auditorias abrangentes. Esta atualização não implementa a campanha 3/7/1.

### R3 — integração #594 e coordenação multifrentes (29/11/2026)

- PR #594: 20/20 workflows GitHub Actions SUCCESS, 44 testes dirigidos e TypeScript aprovados. Merge normal `39130580d1c3ebca860e90475e0783aa16f140bd`; compare HEAD homologado `a65f28d70dffd51dd0017a08a48d237d16c94646` → main imediatamente após merge mostrou zero arquivos diferentes. História de #593 preservada na main reconciliada.
- Produção conferida antes do merge: #593 `0529e0340a362a059331c9f3624e439976612644`, READY `dpl_6H2RoUsTFPujhZAVKC1pnMdmav43`. Nenhuma republicação, alteração de alias, configuração ou Supabase. A antiga preview #592 permanece obsoleta para promoção.
- Ordem permanente do proprietário: alinhamento entre todos os chats, preservação de avanços paralelos e divisão do trabalho como um time. Norma em AGENTS.md (coordenação multifrentes), fila existente #306 e PRs/contratos como fonte compartilhada. Atualizar o estado real por SHA antes de cada edição/merge/publicação. Próxima release deve partir do estado produtivo mais recente, preservar a navegação #593 e comprovar ambiente efetivo de produção e compatibilidade de backend. SEO multissetorial, equidade e 3/7/1 continuam frentes próprias, sem duplicar frentes administrativas já em curso.

### R3 — fechamento de contexto e avanço publicado #596 (29/11/2026)

- #592 e #594 integradas à main; norma de coordenação multifrentes registrada em `a3df2b4bd0957ad6bf24173d72d48ab8f050aec1`. A frente V2 publicou #596 sobre #593: SHA READY `56848e3632cb308b5095b95bea1ef40e31b6b614`, deployment `dpl_Fm8oREJajd42tcHNwpS2EMC4PEGC`, aliases oficiais confirmados; `lovable-editor` igual a esse SHA no GitHub. Sessão/preview do editor Lovable não verificadas (conector indisponível).
- Reconciliação incremental #596: três arquivos já publicados, incluindo ficha e teste com dois conflitos textuais de CTA. Resolvidos para manter a versão publicada exata (diferença zero nos dois arquivos em relação ao READY), que inclui a correção R3 de não atribuir primeiro serviço/cidade do técnico. Testes locais dirigidos: 3 suítes/74 testes aprovados. Sem alteração de LPs congeladas, SQL, flags, pagamentos ou prod. Gate GitHub da nova candidata pendente.
- **Handoff de encerramento:** a integração de #592/#594 está concluída, mas a main contém frentes ainda não promovidas ao domínio (admin, SEO, vínculo de cliente etc.). PR #595 de replay do banco em andamento em frente própria: não duplicar migrations, não declarar backup/compatibilidade completos; seguir roteiro Admin 360. Não promover preview #592 antiga, nem alterar a produção #596 até nova candidata homologada e compatibilidade de ambiente/backend comprovada. V3 visual autenticado, catálogo E2 e programa P2/P3/P4 3/7/1 continuam estabelecidos no checkpoint da frente visual. Esta anotação evita tratar o encerramento de um chat como encerramento de todo o projeto.
- **Encerramento da reconciliação de código:** #597 homologada em 9/9 workflows e integrada por merge `aa2f28f2f9dc962791a2aadffc0403b91c8a6511`; compare candidata → main: zero arquivos diferentes. Compare Production READY #596 → main: 256 commits à frente, zero atrás, portanto todo o histórico publicado foi preservado na main; isso não demonstra que o conteúdo adicional da main foi publicado. Handoff para as frentes existentes (#595 e evolução visual/SEO/3/7/1), sem novo deploy, sem reexecutar os gates homologados e sem declarar o projeto inteiro concluído.
