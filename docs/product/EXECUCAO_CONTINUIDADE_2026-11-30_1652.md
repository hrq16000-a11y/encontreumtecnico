# Encontre um Técnico — continuidade executiva (30/11/2026, 16:52 BRT)

**Referência:** `EUT-20261130-MAIN10D954-CI-ATUALIZADA-QUOTA-PREVIEW`  
**Repositório:** `hrq16000-a11y/encontreumtecnico`  
**Branch oficial:** `main`  
**Main consultada:** `10d9543d3d79c710a437fc02db82f936b20bab6d`  
**Produção:** V4.2a READY — `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`

Este documento registra o delta operacional mais recente. Não substitui AGENTS.md, contratos, dossiê de triagem, documentação de segurança ou runbooks de release.

## 1. Main e coordenação

- Main segue em `10d9543d`; o último commit atualizou o checkpoint compartilhado.
- #665 está integrada à main por `91b025ae`: ajuste isolado de FAQ de climatização, com BTUs, unidade externa, acesso seguro, fotos seguras, orçamento individual e regra explícita de não leilão. Não foram importados preços de outra operação.
- As branches #641, #643 e #595 estão alinhadas à main `10d9543d` (0 commits atrás). HEADs e CI abaixo foram consultados novamente às 16:52 BRT.
- O código Emil Kowalski está adotado como norma documental de Design Engineering. Reanimate está adotado como método de especificação e composição de movimento; não é dependência instalada nem CLI executada. O requisito “portal vivo” é progressivo, por jornada, com reduced-motion, SSR, acessibilidade, fallback e performance preservados.

## 2. HEADs e CI atuais

| PR | HEAD atual | CI no HEAD exato | Estado / próxima ação |
|---|---|---:|---|
| [#630 — triagem inteligente](https://github.com/hrq16000-a11y/encontreumtecnico/pull/630) | `77c29a2315266c1d1015504041d604a74428c40f` | 11/11 SUCCESS | Release seletiva sobre baseline V4.2a; sem Preview hospedado |
| [#641 — Motion M2 diretório/perfis](https://github.com/hrq16000-a11y/encontreumtecnico/pull/641) | `5420bbab802e3649d7709364fe31678b6007eb5d` | 14/14 SUCCESS | Draft; 15 commits à frente/0 atrás da main; aguarda Preview e QA hospedada |
| [#643 — Motion M3 guias](https://github.com/hrq16000-a11y/encontreumtecnico/pull/643) | `b42d9725ae48ea66031bb0ea9cffcaf27e5e66d8` | 2/2 SUCCESS | Draft; 7 commits à frente/0 atrás da main; aguarda Preview e QA hospedada |
| [#595 — reconciliação de migrations](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595) | `87415a43dbf6f5b711ed756fd484b5ea570cd7b7` | 4/4 SUCCESS | Draft; 30 commits à frente/0 atrás da main; HOLD de backup/restauração e paridade |
| [#664 — indicações P2](https://github.com/hrq16000-a11y/encontreumtecnico/pull/664) | `6710111cb04681d4f553b92e0792b2be4d9eeaa4` | 11/11 SUCCESS | Draft; empilhada sobre #595; sem DDL produtiva |
| [#666 — dashboard P3](https://github.com/hrq16000-a11y/encontreumtecnico/pull/666) | `c9397c4959c5b001fc97aad36e73f74ef300c1f3` | 6/6 SUCCESS | Draft; empilhada sobre #664; sem DDL produtiva |
| [#616 — áreas privadas](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616) | `4858758f19034b97b8f684051ff80cfd87731764` | 19/19 SUCCESS | Candidata seletiva; falta Preview e QA hospedada |
| [#619 — Admin 360°](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619) | `1cb1b4111266ab5f863d541f2db4c116372c55cb` | 4/4 SUCCESS | Candidata seletiva; falta Preview e QA autenticada hospedada |
| [#555 — Google Sheets privado](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555) | `82a4b5169da69646ef35325fba2d4ed8853e8360` | 2/2 SUCCESS | Draft/desativada; não ativar OAuth, sincronização ou pull |

**Interpretação dos gates:** SUCCESS confirma apenas os workflows do SHA indicado. Não equivale a Preview READY, QA hospedada, merge, migration aplicada ou publicação.

## 3. Motion e adoção das skills

- M1/#635 consta como integrada à main, com aplicação documental e funcional na Home oficial, feedback localizado em CTAs/cards e movimento progressivo por scroll usando CSS nativo. Não declarar que isso foi publicado além do que o deployment READY comprova.
- M2/#641 contém nove caminhos próprios: perfil público, card de busca, botão voltar ao topo, estilos e testes, changelog e método. HEAD atual CI 14/14. A candidata permanece Draft porque não há Preview hospedado do SHA atual.
- M3/#643 permanece isolada em `/guias`, três caminhos próprios, HEAD atual CI 2/2. Não promover antes de Preview/QA.
- Não instalar bibliotecas, CLIs ou dependências por padrão. CSS/Intersection Observer e dependências já existentes são preferidos; GSAP/Three.js somente quando a interação justificar.

## 4. Triagem e release seletiva

- #630 preserva baseline de release `689aaf980e4dfb636696f0859707bf333e62300d`, com 11/11 workflows SUCCESS no HEAD atual `77c29a23`.
- Runtime da release: `e767252c2cc93ef51a5602a56ccc4db050da8342`. A consulta de deployment por SHA não encontrou Preview Vercel.
- Não retargetear #630 para main nem mesclar a main divergente. A release é seletiva sobre V4.2a.
- Após Preview protegido e QA hospedada: validar 390/768/1440, teclado/toque/foco/reduced-motion, dossiê → funil → persistência canônica → WhatsApp somente após ACK e sessão Admin autorizada. Não gerar lead real nem usar PII durante QA.
- Depois da release aprovada, transportar seletivamente R3.1/R4.1/R5.1 sobre o novo Production READY, preservando a linha de release.

## 5. Migrations, storage e indicações

- Cadeia: #595 → #664 → #666. Todos os HEADs atuais têm CI verde, mas permanecem Draft.
- A #595 registra 86 migrations remotas; cinco baselines não aparecem no ledger. Isso não prova ausência dos objetos SQL. O readback anterior identificou 75 tabelas de aplicação com RLS, 16 funções, 8 triggers, 10 policies esperadas, 4 buckets/7 policies e 2 objetos no bucket de avatares.
- Arquivos WXR, ZIP de mídias e dump SQL constam no inventário, mas o acesso aos bytes originais/materialização falhou. Portanto não há SHA-256, CRC, restore isolado ou prova de backup restaurável.
- O runbook `ops/cutover/MEDIA_RESTORE_GATE.md` define integridade offline, mapeamento por IDs, revisão de titularidade/consentimento e upload controlado. Nenhum avatar foi liberado por correspondência de nome/base de arquivo.
- Nenhuma migration, DDL, repair, seed, cron, alteração de dados ou escrita foi executada no Supabase produtivo. Não executar até backup externo restaurável, restore isolado, paridade integral e rollout/rollback auditados, com autorização explícita.
- P2/P3 não podem ser liberadas isoladamente: dependem da sequência e dos gates da #595.

## 6. Vercel, produção e quota

- Projeto: `msolus/encontreumtecnico`; SSO Preview habilitado.
- Produção permanece V4.2a READY: SHA `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`.
- Rollback V4.1 READY: `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`, SHA `7caa7bda8a4c358661924ff805a4fed772cdcf84`.
- Último deployment M2: `dpl_83AzAokzGmRSbNoV9U76mKgknfKM`, CANCELED por ignored-build-step; SHA `4dc55ed90ec9b0dda0d5596fd50040c919b18ef4`. Não é Preview da #630 nem prova de falha do runtime atual.
- O erro 402 `api-deployments-free-per-day` registrou `retry-after: 86400s` às 03:52 BRT de 30/11. Às 16:52 BRT a janela ainda está ativa. Reconsultar após 03:52 BRT de 01/12/2026; não repetir deploy antes disso, não contornar quota e não alterar plano.
- Nenhum deployment novo ou alteração de produção foi feito nesta rodada.

## 7. Próxima sequência operacional

1. Após 03:52 BRT de 01/12: consultar quota e registros existentes; fazer no máximo uma tentativa de Preview protegido da #630 se a quota estiver liberada.
2. Se Preview READY: homologar fluxo e acessibilidade, registrar evidência no dossiê e obter GO.
3. Publicar seletivamente a release de triagem, verificar READY, aliases e rollback.
4. Só então transportar R3.1/R4.1/R5.1 sobre o novo READY.
5. M2/M3 continuam Draft até Preview e QA hospedada. A cadeia #595/#664/#666 continua HOLD até backup/paridade/autorizações.

**Estado executivo:** main e documentação de continuidade consultadas; #665 integrada; M1 integrada na main; M2/M3 com CI verde e branches sincronizadas; triagem #630 com CI verde sem Preview; #595/#664/#666 com CI verde mas HOLD; #616/#619 sem QA hospedada; produção V4.2a intacta.

**Próximo código de retomada:** `EUT-20261201-QUOTA-RECHECK-630-PREVIEW-RELEASE-AND-M2M3`.
