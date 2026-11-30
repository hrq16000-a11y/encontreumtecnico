# Encontre um Técnico — continuidade executiva (30/11/2026, 19:22 BRT)

**Referência:** `EUT-20261130-MAIN7C8BE4-REANIMATE-M1-M2M3-QUOTA`  
**Repositório:** `hrq16000-a11y/encontreumtecnico`  
**Main atual consultada:** `7c8be4f0bffeb02dbb61cfa206740e31042efdd9`  
**Produção:** V4.2a READY — `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`

Este checkpoint atualiza o registro das 16:52 BRT após nova leitura de GitHub, CI, skills e deployments. É aditivo: não invalida os contratos, os runbooks, o dossiê de triagem ou o checkpoint anterior.

## 1. O que foi reconsultado agora

- Branch main: `7c8be4f0bffeb02dbb61cfa206740e31042efdd9`.
- CI reconsultada nos oito HEADs listados na seção 3; todos os workflows indicados permanecem SUCCESS no SHA exato.
- Deployments Vercel: nenhum deployment novo desde o snapshot anterior; último M2 continua CANCELED e Production V4.2a permanece READY.
- Root `AGENTS.md`, `docs/AGENTS.md`, `EMIL_DESIGN_ENGINEERING.md`, `CINEMATIC_MOTION_SCROLL_EXPERIENCE.md` e checkpoint visual foram lidos.
- Não foram executados testes manuais, novos workflows, build local, deploy, alteração de banco ou alteração de runtime nesta atualização.

## 2. Skills: integração real versus adoção documental

### Emil Kowalski

- **Adotado como norma do repositório**, registrado no root `AGENTS.md` e em `docs/skills/EMIL_DESIGN_ENGINEERING.md`.
- A referência upstream está pinada/documentada em `cdc447ac47ade70daa931b5134a56f9ba0b26e95`, com foco nos módulos `animate` e `emil-design-eng`.
- Não é uma dependência runtime nem uma CLI instalada. Antes de qualquer trabalho visual, seguir a síntese local e as regras de projeto.

### Reanimate

- **Método adotado e documentado**, não software instalado. `docs/skills/CINEMATIC_MOTION_SCROLL_EXPERIENCE.md` registra a fonte oficial, README, `skills/reanimate/SKILL.md` e licença MIT consultados no upstream `3f7a55a2986a84ca2173e86ee9127eefe31d046d`.
- O contrato local descreve o método: alvo/gatilho, ordem, propriedades, estados, duração/easing, interrupção, saída, fallback, reduced-motion, comparação no mesmo viewport e publicação seletiva.
- Não executar instalador, npx, Bun, Chromium/ffmpeg adicional, captura GPU ou ferramentas pesadas sem necessidade e autorização. CSS/WAAPI/IntersectionObserver e dependências existentes bastam para os recortes atuais.
- A licença MIT do repositório não concede licença sobre sites, imagens, shaders, fontes ou ativos de terceiros.

### Skill transversal PR #397

- PR [#397](https://github.com/hrq16000-a11y/encontreumtecnico/pull/397) continua aberta e Draft, HEAD `07d1117fa9378b3a2df6e92a988058bc13146881`, 4 commits à frente e 522 atrás da main no snapshot consultado; CI 1/1 SUCCESS.
- A PR contém `.agents/skills/shared-reference-intelligence/SKILL.md`, um pequeno trecho de roteamento em `AGENTS.md` e `docs/integrations/agent-tools-selection-2026-11-21.md`.
- Os dois arquivos novos e o diretório `.agents/skills/shared-reference-intelligence/` **não existem na main** (404 confirmado). Portanto a skill transversal específica da #397 **não está integrada**.
- Entretanto, o conteúdo que afeta diretamente o EUT já está coberto pelas normas atuais em `AGENTS.md`, `docs/skills/EMIL_DESIGN_ENGINEERING.md`, `docs/skills/CINEMATIC_MOTION_SCROLL_EXPERIENCE.md` e matriz de compatibilidade. A PR #397 é antiga, muito atrás e não deve ser mesclada integralmente nem rebaseada às cegas. Não é dependência para prosseguir com M1/M2/M3.
- Decisão: não duplicar documentação nem abrir nova PR de skill nesta fase. Se uma lacuna transversal real surgir, portar apenas o conteúdo necessário em micro-PR nova, baseada na main atual.

## 3. HEADs e CI atuais — reconsulta 19:22 BRT

| PR | HEAD | CI no HEAD exato | Situação |
|---|---|---:|---|
| [#630 triagem](https://github.com/hrq16000-a11y/encontreumtecnico/pull/630) | `77c29a2315266c1d1015504041d604a74428c40f` | 11/11 SUCCESS | Release seletiva sobre V4.2a; sem Preview comprovado |
| [#641 Motion M2](https://github.com/hrq16000-a11y/encontreumtecnico/pull/641) | `5420bbab802e3649d7709364fe31678b6007eb5d` | 14/14 SUCCESS | Draft; sem Preview/QA hospedada |
| [#643 Guias M3](https://github.com/hrq16000-a11y/encontreumtecnico/pull/643) | `b42d9725ae48ea66031bb0ea9cffcaf27e5e66d8` | 2/2 SUCCESS | Draft; sem Preview/QA hospedada |
| [#595 migrations](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595) | `87415a43dbf6f5b711ed756fd484b5ea570cd7b7` | 4/4 SUCCESS | Draft/HOLD por backup/restauração/paridade |
| [#664 indicações P2](https://github.com/hrq16000-a11y/encontreumtecnico/pull/664) | `6710111cb04681d4f553b92e0792b2be4d9eeaa4` | 11/11 SUCCESS | Draft empilhada sobre #595 |
| [#666 dashboard P3](https://github.com/hrq16000-a11y/encontreumtecnico/pull/666) | `c9397c4959c5b001fc97aad36e73f74ef300c1f3` | 6/6 SUCCESS | Draft empilhada sobre #664 |
| [#616 áreas privadas](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616) | `4858758f19034b97b8f684051ff80cfd87731764` | 19/19 SUCCESS | Candidata seletiva; sem Preview/QA hospedada |
| [#619 Admin 360°](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619) | `1cb1b4111266ab5f863d541f2db4c116372c55cb` | 4/4 SUCCESS | Candidata seletiva; sem Preview/QA autenticada |

Os commits documentais `ac4091da` e `7c8be4f0` foram acrescentados à main depois da base `10d9543d`. São apenas checkpoints/links; não reescrever branches de runtime para absorvê-los sem necessidade. PRs seguem mergeable, e seus deltas próprios não se sobrepõem a esses docs.

## 4. Estado da evolução visual M1/M2/M3

- **M1/#635:** PR integrada à main em `1c5a50f4de573eab16ac9a722f9458922f5eedd1`. A implementação da Home está na main. O recorte M1 inclui feedback de CTAs, movimento discreto dos filhos de cards e marcador progressivo de seção. Não confundir merge à main com publicação: Production READY permanece V4.2a, anterior à release visual.
- **M2/#641:** diretório, perfis públicos, card de busca e botão voltar ao topo; CI 14/14. Branch preserva os nove caminhos próprios e está Draft/HOLD até Preview/QA hospedada.
- **M3/#643:** hub editorial /guias; CI 2/2. Três arquivos próprios; Draft/HOLD até Preview/QA hospedada.
- A visão “portal vivo” vale para todas as jornadas, não movimento compulsório em cada elemento: Home/editorial pode usar narrativa progressiva; diretório/perfis usam feedback contextual; formulários e áreas privadas priorizam estados e foco; administração prioriza resposta imediata. Preservar SSR, LCP/CLS/INP, SEO, reduced-motion, teclado, toque, leitura e LPs congeladas.
- Não instalar dependências nem iniciar M4 antes de liberar e homologar o transporte seletivo já pronto.

## 5. Vercel, produção e quota

- Últimos deployments consultados permanecem: M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM` CANCELED; Production V4.2a `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe` READY; rollback V4.1 `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L` READY.
- Nenhum Preview comprovado para o HEAD atual da #630, #641 ou #643.
- Quota: HTTP 402 `api-deployments-free-per-day`, `retry-after: 86400s` registrado às 03:52 BRT de 30/11. Próxima reconsulta após **03:52 BRT de 01/12/2026**. Às 19:22 BRT de 30/11, ainda não havia expirado.
- Não fazer tentativa de deploy antes da janela, não contornar quota e não alterar plano.

## 6. Banco, storage e indicações

- #595 → #664 → #666 permanecem Draft/HOLD.
- WXR, ZIP de mídias e dump SQL continuam sem bytes materializados para prova de integridade. Sem SHA-256/CRC, restore isolado e prova de backup restaurável.
- Nenhuma migration, DDL, repair, seed, cron ou escrita foi executada no Supabase produtivo. Não executar sem backup externo restaurável, restore isolado, paridade integral e rollout/rollback auditados, além de autorização explícita.
- P2/P3 não podem ser liberadas isoladamente.

## 7. Próximas ações, em ordem

1. Aguardar 03:52 BRT de 01/12; reconsultar deployments/limite e, se liberado, realizar no máximo uma tentativa controlada de Preview da #630.
2. Se Preview READY, homologar triagem, acessibilidade e handoff no escopo já documentado; obter GO e publicar seletivamente sobre o novo Production READY.
3. Transportar M1/M2/M3 apenas conforme manifesto e gates já existentes, sem duplicar CSS cumulativo; M2/M3 exigem Preview e QA hospedada.
4. Só depois seguir para R3.1/R4.1/R5.1, mantendo a linha de release.
5. Prosseguir com #595/#664/#666 apenas quando backup/paridade e rollout estiverem comprovados.

**Estado:** main/documentação atualizadas; M1 integrada à main mas não comprovada em produção; M2/M3 com CI verde, aguardando Preview/QA; triagem #630 CI verde, aguardando Preview; Admin/áreas privadas CI verde, aguardando Preview/QA; indicações e migrations em HOLD; produção V4.2a intacta.

**Próxima referência:** `EUT-20261201-QUOTA-RECHECK-630-PREVIEW-RELEASE-M1M2M3`.
