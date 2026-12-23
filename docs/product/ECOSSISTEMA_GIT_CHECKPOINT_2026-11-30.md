# Encontre um Técnico — checkpoint Git do ecossistema

**Data:** 30/11/2026  
**Branch oficial:** `main`  
**HEAD consultado:** `b3d5b24c576f82253956068873e50bf9a709f30b`

Este registro complementa o checkpoint visual principal. Registra somente o delta de conciliação atual; não substitui os contratos de produto, segurança, privacidade ou release.

## 1. Evolução visual e editorial

| PR | HEAD | Estado | CI do HEAD | Próxima ação |
|---|---|---|---|---|
| [#641 — V4.5-M2 diretório/perfis](https://github.com/hrq16000-a11y/encontreumtecnico/pull/641) | `84777e1df4bf6271d08c937fb2ccd4e040327db7` | Draft; 13 commits próprios, 5 atrás da main | 14 workflows SUCCESS | Reconciliação 3-way; preservar delta de diretório/perfis; preview e QA hospedada ainda não comprovados |
| [#643 — V4.5-M3 guias](https://github.com/hrq16000-a11y/encontreumtecnico/pull/643) | `a175b8f7ed214eb1f1cd47e7361ec90de2514d26` | Draft; 5 commits próprios, 5 atrás da main | CI + gate legal/editorial SUCCESS | Reconciliação 3-way isolada; preview e QA hospedada ainda não comprovados |

Não fazer merge bruto das branches divergidas, não converter Draft para Ready sem preview/QA e não reexecutar gates já aprovados no mesmo SHA.

## 2. Indicações, migrations e áreas privadas

| PR | HEAD | Estado e evidência |
|---|---|---|
| [#595 — histórico de migrations](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595) | `08249c3c26958c2f0bcffc00ab8fbc8f01d99ffb` | Draft; P0 cadastro/Auth local, CI e OTP Auth local SUCCESS |
| [#664 — ledger privado P2](https://github.com/hrq16000-a11y/encontreumtecnico/pull/664) | `96f6207ee85231fecf0a24c4fc60ea9e28578c1a` | Draft, empilhada sobre #595; 11 workflows SUCCESS |
| [#666 — dashboard P3](https://github.com/hrq16000-a11y/encontreumtecnico/pull/666) | `5786389a5cb5e84fc89453ee4b0e4c4aca5505b1` | Draft, empilhada sobre #664; 6 workflows SUCCESS |

Nenhuma migration, DDL, cron ou alteração de dados foi aplicada ao Supabase produtivo. A aprovação de CI não autoriza rollout. A cadeia #595 → #664 → #666 exige backup externo restaurável, paridade, revisão SQL e autorização explícita antes de qualquer mudança produtiva.

## 3. Candidatas de release sobre baseline de produção

- [#630 — triagem inteligente](https://github.com/hrq16000-a11y/encontreumtecnico/pull/630), HEAD `77c29a2315266c1d1015504041d604a74428c40f`: 11 workflows SUCCESS; branch-base `release/eut-prod-baseline-lp2-20261129`; sem deployment/preview comprovado para este SHA.
- [#616 — áreas privadas](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616), HEAD `4858758f19034b97b8f684051ff80cfd87731764`: 19 workflows SUCCESS; mesma baseline de release; sem deployment/preview comprovado.
- [#619 — Admin 360°](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619), HEAD `1cb1b4111266ab5f863d541f2db4c116372c55cb`: 4 workflows SUCCESS; mesma baseline de release; sem deployment/preview comprovado.
- [#555 — Google Sheets privado](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555) permanece Draft/desativada. Não ativar OAuth, sincronização ou integração externa apenas por CI verde.

## 4. Produção e referências visuais

- Última evidência de produção registrada: **V4.2a READY**, SHA `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`.
- Não foi encontrada evidência de deployment novo para #630, #616, #619, #641, #643, #664 ou #666.
- Emil Kowalski está adotado como norma de design engineering. Reanimate está documentado como método de especificação de movimento, não como software/CLI instalado. Não executar setup, captura pesada ou instalação automática.
- O requisito “portal vivo” vale para todas as jornadas, com motion contextual e interruptível, fallback estático, reduced-motion, foco/teclado, SSR, LCP, SEO e acessibilidade preservados. Não animar elementos por obrigação nem esconder conteúdo essencial.

## 5. Próxima sequência executável

1. Obter uma janela de preview/homologação protegida para os candidatos com CI aprovado, sem contornar quota ou controles de publicação.
2. Conciliar #641 e #643 em três vias contra o HEAD atual da main, sem sobrescrever commits paralelos e mantendo M2/M3 separados.
3. Preservar #595 → #664 → #666 como cadeia Draft até concluir backup externo restaurável, paridade e revisão SQL; solicitar autorização antes de qualquer aplicação produtiva.
4. Atualizar este checkpoint apenas com novos deltas e evidências. Não declarar integração, publicação ou homologação com base somente em CI.

**Estado resumido:** implementação e CI aprovados em várias candidatas; branches de motion ainda Draft/divergidas; cadeia de migrations/indicações ainda Draft; releases seletivas sem preview/deployment atual comprovado; produção permanece na última baseline documentada V4.2a.


## 6. Atualização conciliada — 30/11/2026 16:39 BRT — EUT-20261130-MAINB1BF-QUOTA630-PR641-643-595-664-666

### Fonte de verdade
- Main atual: `b1bf01e244c6c959b6a2fb3da659cc05cd49be53` (`docs(eut): link current ecosystem checkpoint`). Este commit adicionou somente `docs/AGENTS.md`, que aponta para este checkpoint.
- A PR #665 foi integrada à main pelo merge `91b025aea136021bc2a6a531b9db41f8e07d0cec`; mudança restrita a `src/lib/guide-faqs.ts`. FAQ de climatização agora pede capacidade em BTUs, posição da unidade externa, condições de acesso e fotos seguras; mantém orçamento individual e explicita que o portal não promove leilão de menor preço. CI da PR: 1/1 SUCCESS. Nenhum preço de outra operação foi importado. Merge na main não equivale a publicação em produção.

### Motion e conteúdo editorial — branches reconciliadas com main
- [#641 — V4.5-M2 diretório/perfis](https://github.com/hrq16000-a11y/encontreumtecnico/pull/641): HEAD `eb444b038fd883202ef9a19ef24dc7aeeb3defb7`; base `main` exatamente em `b1bf01e2`; 14 commits à frente/0 atrás; 14/14 workflows SUCCESS; Draft. Mantém nove caminhos de diff (checkpoint visual, changelog/método Reanimate, perfil público, card de busca, estilos e testes). Sem deployment por SHA. Não converter para Ready nem integrar antes de Preview protegido e QA visual hospedada.
- [#643 — V4.5-M3 /guias](https://github.com/hrq16000-a11y/encontreumtecnico/pull/643): HEAD `b35d0f83a88a6032a0b8d412f9979fee9a8c93b3`; base `main` exatamente em `b1bf01e2`; 6 commits à frente/0 atrás; 2/2 workflows SUCCESS; Draft. Diff restrito a `src/routes/guias.index.tsx` e dois testes. Sem deployment por SHA. Manter separada e aguardar Preview/QA.
- A reconciliação foi feita nos próprios PRs por atualização de base/branch, sem mesclar código visual na main. Os dois HEADs atuais substituem os snapshots anteriores `84777e1d` e `a175b8f7`.

### Triagem e releases seletivas
- [#630 — triagem/dossiê](https://github.com/hrq16000-a11y/encontreumtecnico/pull/630): HEAD `77c29a2315266c1d1015504041d604a74428c40f`; base de release `689aaf980e4dfb636696f0859707bf333e62300d`; 17 commits à frente/0 atrás; 11/11 workflows SUCCESS; mergeable, não Draft. O runtime de release `e767252c2cc93ef51a5602a56ccc4db050da8342` foi consultado na Vercel e não tem deployment/Preview. Não retargetear para main nem integrar diretamente.
- [#616 — áreas privadas](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616): HEAD `4858758f19034b97b8f684051ff80cfd87731764`; 19/19 workflows SUCCESS; continua sobre baseline V4.2a, sem Preview/QA hospedada comprovada.
- [#619 — Admin 360°](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619): HEAD `1cb1b4111266ab5f863d541f2db4c116372c55cb`; 4/4 workflows SUCCESS; continua sobre baseline V4.2a, sem Preview/QA autenticada hospedada comprovada.
- #630, #616 e #619 são releases seletivas independentes sobre a mesma baseline. Não misturar seus deltas nem fazer um merge genérico da main.

### Migrations e indicações — cadeia atual
- [#595 — histórico de migrations](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595): HEAD `08249c3c26958c2f0bcffc00ab8fbc8f01d99ffb`, Draft. A branch ainda está 29 commits à frente/2 atrás da main atual; os dois commits ausentes são documentais (`docs/AGENTS.md` e este checkpoint). CI do HEAD atual: workflows retornados SUCCESS; a descrição da PR registra 4/4. O HOLD técnico permanece por falta de backup externo restaurável e paridade integral de objetos, funções, triggers, policies, grants e Storage. Não executar `db push`, `migration repair`, DDL ou SQL produtivo.
- [#664 — ledger privado P2 3/7/1](https://github.com/hrq16000-a11y/encontreumtecnico/pull/664): HEAD `96f6207ee85231fecf0a24c4fc60ea9e28578c1a`, cinco commits à frente/0 atrás da #595; 11 workflows retornados SUCCESS (descrição da PR registra 12/12); Draft e empilhada. Não integrar isoladamente.
- [#666 — dashboard P3](https://github.com/hrq16000-a11y/encontreumtecnico/pull/666): HEAD `5786389a5cb5e84fc89453ee4b0e4c4aca5505b1`, cinco commits à frente/0 atrás da #664; todos os seis workflows retornados SUCCESS (descrição da PR registra 7/7); Draft e empilhada. Nenhuma migration, DDL, cron ou dado foi aplicado ao Supabase produtivo.
- A cadeia correta continua #595 → #664 → #666. P2/P3 não são operacionais em produção.
- [#555 — Google Sheets](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555): HEAD `82a4b5169da69646ef35325fba2d4ed8853e8360`, Draft/desativada, 2/2 SUCCESS. Não ativar OAuth, sincronização ou pull sem ACL, retenção, lease e piloto autorizado.

### Produção, quota e ação seguinte
- Produção oficial permanece **V4.2a READY**, SHA `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, aliases oficiais preservados. Rollback V4.1 READY: `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`.
- O latest da Vercel ainda é M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM`, estado CANCELED por ignored-build-step; não é Preview da #630 nem prova de regressão do runtime. A proteção SSO de Preview está ativa.
- Último HTTP 402 `api-deployments-free-per-day` registrou `retry-after: 86400s` às 03:52 BRT de 30/11. Hora local consultada: 16:39 BRT de 30/11; janela ainda não expirou. Não repetir tentativa nem contornar quota. Reconsultar após 03:52 BRT de 01/12/2026.
- Após a janela, reconsultar quota e deployment records; se liberado, criar uma única Preview protegida da #630 usando a branch `release/eut-ai-triage-dossier-on-ready-20261130` e runtime SHA `e767252c2cc93ef51a5602a56ccc4db050da8342`, sem target production, alias ou forceNew. Se READY, fazer QA hospedada 390/768/1440, teclado/toque/foco/reduced-motion, dossiê → funil → persistência canônica → WhatsApp após ACK e sessão Admin autorizada; sem lead real ou PII. Somente após GO publicar seletivamente e confirmar READY/aliases/rollback.
- Depois da release de triagem, transportar R3.1/R4.1/R5.1 já integradas na main para uma candidata nova sobre o novo Production READY, conciliando os deltas do funil/handoff sem importar os commits não relacionados da main.

**Estado executivo:** main e documentação conciliadas; #665 integrada na main; Motion M2/M3 sincronizadas com main e CI verde, mas aguardando Preview; triagem #630 pronta em CI mas sem Preview devido à quota; #595/#664/#666 continuam Draft/HOLD por backup/paridade; #616/#619 sem QA hospedada; produção V4.2a intacta.

**Referência de continuidade:** `EUT-20261130-MAINB1BF-QUOTA630-PR641-643-595-664-666`.


## 7. Atualização pós-checkpoint — 30/11/2026 — A1.9 e reconciliação paralela
- Main avançou documentalmente para `10d9543d3d79c710a437fc02db82f936b20bab6d` após `b1bf01e2`; delta da main limitado a `docs/AGENTS.md` e este checkpoint. A atualização foi preservada sem sobreposição nos 93 caminhos da #595.
- A1.9: Supabase EUT ACTIVE_HEALTHY / PostgreSQL 17.11; 86 migrations remotas, latest `20261129063735`; cinco baselines não registrados. Preflight read-only **209/209 METADATA_PASS_ONLY**; 75 tabelas de aplicação com RLS; catálogo IBGE 5.571; 16 funções, 8 triggers ativos e 10 policies esperadas presentes. Fingerprints produtivos de `eut_admin_users_unified_360`, `eut_admin_technician_record_archive`, `eut_guard_managed_employer`, `eut_account_operational` e `eut_admin_legacy_action` confirmados.
- Storage read-only: 4 buckets, 7 policies, 2 objetos em `eut-technician-avatars`, 0 em `eut-legacy-media` e nos outros dois buckets. A observação anterior de “zero objetos” foi corrigida em `ops/cutover/MEDIA_RESTORE_GATE.md`.
- WXR 35.398.989 bytes, media ZIP 113.808.220 bytes e dump SQL 98.201.630 bytes aparecem no inventário da Library, mas raw-byte materialization falhou para todos os três. Não há checksums nem restore provado. #595 segue Draft/HOLD; nenhuma escrita/migration/DDL/repair foi executada no Supabase.
- A cadeia #595 → #664 → #666 deve ser mantida empilhada; M2 #641 e M3 #643 seguem separadas. Todos os branches serão reconciliados com a main documental `10d9543d` por merge normal, sem rebase/force-push; depois conferir CI do novo HEAD, sem herdar aprovações de SHA antigo.
- Produção segue V4.2a READY, SHA `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; sem deployment novo confirmado para as candidatas. CI verde não equivale a Preview, QA hospedada ou publicação.
