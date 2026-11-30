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
