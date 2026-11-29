# Encontre um Técnico — checkpoint de evolução visual e navegação

**Data:** 29/11/2026. Continuidade incremental; não reiniciar a Home nem as LPs. GitHub é fonte de verdade técnica; produção é confirmada pelos aliases oficiais e pelo SHA efetivamente READY. Desenvolver no Git, evitar consumo/filas Lovable, nunca forçar refs públicas.

## Contratos permanentes
- [Posicionamento, valorização e indicações](CONTRATO_POSICIONAMENTO_INDICACOES_E_VALORIZACAO_2026-11-29.md): portal especializado multissetorial, cliente descreve o sintoma, contato/negociação direta, receita somente do cliente, técnico gratuito, origem cadastral neutra e mérito real. Não simular avaliações, disponibilidade, cliques ou recompensas.
- [Localização automática e reutilizada](../CONTRATO_UNIVERSAL_LOCALIZACAO_AUTOMATICA.md): localidade única cidade/UF associada, preenchimento e seleção automáticos quando confiáveis, IP/geo/rede quando possível e GPS como último recurso autorizado; não confundir cidade do profissional com a do cliente.
- [Expansão técnica](EXPANSAO_CATALOGO_TECNICO_2026-11-29.md): catálogo canônico ativo; TV, celular, tablet, rádio, som, consoles, eletrônicos e impressoras. Sem inferir oferta de um serviço não ativo, sem inventar perfis.
- LP2, LP3 e LP4 congeladas. Visita ao endereço do cliente, coleta/reparo/entrega combinados ou suporte remoto; não encaminhar para residência do técnico por padrão.

## Checkpoint confirmado antes desta alteração

| Entrega | Evidência e situação |
|---|---|
| Home e busca contextual | Reformulação oficial baseada no conceito experimental e regras de descoberta; preservar o que já está publicado. LPs não são alvo desta rodada. |
| E1 expansão técnica | #589, propostas 5 famílias / 26 serviços; incorporada à produção pela #591. Ativação efetiva e cobertura por profissional não demonstradas. |
| P1 valorização | #591, contrato e divulgação voluntária do perfil/convite; destaque 3/7/1 documentado, não afirmar ativo. |
| V1 navegação privada | #593, publicada em SHA 0529e0340a362a059331c9f3624e439976612644, READY dpl_6H2RoUsTFPujhZAVKC1pnMdmav43, ambos os aliases .com.br; lovable-editor no mesmo SHA no início da rodada. 1202 testes locais/19 workflows; entradas públicas conferidas; homologação interna autenticada e dimensões reais pendentes. |
| R3 reconciliação | #592 e #594 em frente paralela; não substituir main divergente nem disputar alterações administrativas. Base main observada c01c4b24393147f39b299d73558c44ead138670f. #594 incorpora #593 preservando correções e flags. A correção R3 já existente que evita selecionar o primeiro serviço automaticamente é reutilizada nesta rodada, não reimplementada como nova entrega. |

## V2 — ficha pública: entrada visual compacta e atendimento contextual

Escopo: somente apresentação pública do perfil e seus testes, sem mudar as rotas de catálogo, canonical, schema, permissões, pagamento, RPCs, contrato de captura ou dados.

- Avatar e identidade lado a lado, área inicial compacta e navegação com duas colunas mobile, três no tablet, até cinco no desktop. Compartilhar/copiar são ações secundárias, sem tokens ou dados privados.
- Primário “Descrever meu problema” abre o funil canônico existente em pop-up/sheet, com identificação exata do profissional, **sem escolher o primeiro serviço ou usar a cidade do técnico como localização do cliente**. O CTA de um serviço escolhido continua transportando seu contexto.
- “Registrar pedido na minha conta” permanece como entrada distinta do pedido privado ao técnico selecionado, com vínculo explícito e consentimento existente. Não é substituído pela triagem pública, que registra o interesse para a equipe. Atalhos mobile consistentes e safe area.
- Não altera catálogo/benefícios, não reduz privacidade, não cria rotas/fluxos paralelos, não envia solicitações pelo mero clique. Pagamento continua com o comportamento vigente. Sem SQL/dados reais.
- Validação local desta candidata: 105 testes dirigidos (7 suítes: ficha, modal, assistência, contexto, localização e SEO/404) + TypeScript aprovados. A aprovação da CI, merge, deployment e paridade do editor serão registrados na PR e confirmados separadamente. Teste DOM simulado não equivale a visual autenticado.

## Fila de continuidade (não duplicar trabalho de outra frente)

1. V2: gates CI e release isolada sobre Production READY atual; sincronizar editor apenas com fast-forward seguro, após confirmar ambos os aliases. Se a produção avançar, comparar e transportar somente o diff necessário.
2. V3: homologar navegação real autenticada com conta autorizada ou ambiente sintético isolado, dimensões 390/768/1440, formulários e rascunhos, sem registros de teste em produção. Depois corrigir apenas lacunas comprovadas em perfil/pedidos do cliente/prestador.
3. E2: ativação auditada do catálogo de eletrônicos e aferir cobertura real; E3 expansão subsequente, E4 páginas/SEO conforme oferta. Não prometer serviço onde não há oferta.
4. P2: migração 3/7/1 e ledger idempotente auditado, confirmar andamento da frente de banco antes de qualquer execução; preservar política e backup/rollback. P3: dashboard/popup e progresso **somente com dados confirmados pelo servidor**; P4: feedback verificável, perfil compartilhável e mérito. No mínimo três etapas P permanecem pendentes de confirmação nesta frente.
5. R3/admin seguem em suas PRs próprias. Se houver mudança publicada, começar pela revisão incremental, não repetir auditorias/testes anteriores nem sobrescrever avanços.

A cada rodada registrar SHA/PR, testes, READY/aliases, rollback e sincronismo do editor — distinção clara entre projeto, código integrado, produção e validação real.

## V3.1 — recuperação da completude cadastral (inspeção incremental)
- Main de partida `8807c573bfa959f2fbfeed886fc393f4ffea901c`, #597 integrada; Production READY `56848e3632cb308b5095b95bea1ef40e31b6b614` / `dpl_Fm8oREJajd42tcHNwpS2EMC4PEGC`; aliases .com.br e `lovable-editor` conferidos. A #595 continua em frente própria (86 migrations aplicadas observadas); não promover main divergente nem fazer repair/push remoto.
- Leitura agregada do Supabase dedicado: 505 resultados públicos da RPC de fichas administradas retornam categoria e serviço vazios; sete resultados elegíveis da tabela de técnicos têm ambos preenchidos. A RPC projeta diretamente `category_slugs` e `service_slugs`; a lacuna é cadastral, não um erro de renderização. Nenhum desses 505 possui vínculo exato com perfil do portal ou chave equivalente na tabela de serviços legados examinada. Não inferir identidade por nome, DDD, telefone ou proximidade e não desabilitar fichas.
- Catálogo observado: 10 categorias ativas, 25 serviços ativos. As cinco famílias e 26 serviços de E1 continuam sem ativação comprovada. E2 deve estabelecer a oferta real sem falsos vínculos; E3/E4 não podem alegar disponibilidade não comprovada.
- Microcorreção V3.1: filtro de completude no diretório administrativo existente, antes da paginação, combinável com situação/localidade. Somente campos persistidos conhecidos; exclui referências históricas não vinculadas e demos. Não afirma total nem oferece ação em uma consulta incompleta. Abre os editores auditados existentes; nenhuma alteração automática, SQL de escrita, dados reais, autorização, ranking, LP ou dependência.
- Validação inicial: 19 asserções locais executadas diretamente sobre o helper TypeScript (campos vazios/parciais/completos, ausência de dados e demo), diff check aprovado; suíte CI e QA autenticada/responsiva seguem gates separados. Não simular homologação, não criar conta/lead em produção. A correção não atribui especialidades aos 505 registros: exigir evidência e decisão cadastral individual por identidade exata ou lote auditado, sem inferência.
- Próximo passo V3: homologação autenticada cliente/prestador 390/768/1440, incluindo persistência e autorização, em ambiente isolado após disponibilidade do replay; publicar microcorreção somente após gates e base READY atual. P2, P3, E2–E4 e P4 continuam por concluir.


## Status consolidado após a release E2.1 #602 — 29/11/2026

- **Main atual:** `15730518c6609c45b127b264279f051938f734e3`. Inclui V3.1 (#598), E2.1 (#601) e a correção exclusivamente de teste #600. #601 foi integrada em `3208b86cba5a333536532c29911e7c27c21972fc`; #600 foi integrada em `15730518c6609c45b127b264279f051938f734e3`.
- **Production READY:** `dpl_631yoftSRHfNmDDMMezMdzCbvgvQ`, SHA `d9d4894544b7824ca23235365e48f2379c618a8d`, branch `release/eut-e2-activation-readiness-20261129`. Aliases confirmados: `encontreumtecnico.com.br`, `www.encontreumtecnico.com.br`, `encontreumtecnico.com` e `www.encontreumtecnico.com`.
- **Lovable/Git:** branch `lovable-editor` conferida no mesmo SHA `d9d4894544b7824ca23235365e48f2379c618a8d`. Nenhuma fila do Lovable foi executada.
- **E2.1 entregue e publicada:** conferência das cinco famílias/26 serviços, detecção de duplicidade e conflitos de categoria/slug, bloqueio de escrita em leitura parcial/indisponível e releitura segura. QA local reportado pela PR #601: 30 testes direcionados, TypeScript e Chromium em 390/768/1440 aprovados. Sem SQL, migração, escrita em dados reais, alteração de permissões ou ativação automática.
- **Ainda não operacionalmente ativado:** Google 2FA e homologação administrativa autenticada continuam pendentes; as cinco famílias e os 26 serviços ainda não têm ativação/cobertura comprovadas. Não afirmar disponibilidade pública nem criar vínculos de profissionais sem evidência. E2 continua pendente até autorização de ativação e leitura posterior do catálogo.
- **Gate de navegação anônima:** PR #600 corrigiu o marcador esperado de `/area-cliente` para o texto da rota padrão (`Entrar na minha conta`). CI e Chromium live navigation smoke read-only passaram; a mudança não altera runtime.
- **Banco:** PR #595 permanece em Draft para replay/backup/histórico. A observação anterior de 86 migrations aplicadas não autoriza repair, push remoto, SQL ou migração. Preservar a proteção e o procedimento de rollback.
- **Separação Main/Production:** a release #602 promoveu apenas a árvore E2.1 homologada sobre a base READY. A divergência em relação à Main é intencional; não promover a Main inteira nem transportar funcionalidades não homologadas.

**Próxima ação:** homologação autenticada do painel com conta autorizada e 2FA, confirmar o snapshot atual do catálogo e cobertura real; somente então decidir a ativação explícita das famílias/serviços. Nenhuma escrita em produção nesta etapa.


## Conciliação transversal e plano das sete rodadas — 29/11/2026

Este adendo atualiza o checkpoint visual com a publicação posterior e a conciliação dos chats paralelos. O documento administrativo complementar é `docs/admin/ADMIN_360_RELEASE_CHECKPOINT_2026-11-29.md` (PR #612).

### Estado atual verificado

- **Main:** `79d2e8cab2e987570bb3c1ea484dae34065b8622` (inclui PR #612, documentação Admin 360).
- **Production READY:** `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`, deployment `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`, branch `release/eut-prod-baseline-lp2-20261129`.
- **Rollback READY anterior:** `9e7e89afa4e4c4f820bf11f7c06713cb5b54442f`, deployment `dpl_2QQcxAZwmfa4fZ4Xomqui91tzVWq`.
- **Aliases do deployment vigente:** `www.encontreumtecnico.com.br`, `encontreumtecnico.com.br`, `www.encontreumtecnico.com` e `encontreumtecnico.com`; Vercel reportou `aliasError: null`.
- **lovable-editor:** exatamente no SHA de produção `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`. Nenhuma fila Lovable executada.
- **Release #610:** transportou seletivamente o drawer mobile da #609 sobre o READY #608; drawer, shell administrativo independente e compatibilidade LP2 estão publicados. A verificação de runtime pós-deploy não encontrou falhas fatais na janela consultada; inspeção visual autenticada manual permanece não concluída por SSO.
- **Main/Production:** continuam deliberadamente divergentes. Não promover a main inteira nem substituir a árvore de produção. Fazer transporte seletivo por arquivo/commit sobre o READY atual, com rollback preservado.

### Conciliação das frentes paralelas

- **#570 / H5C:** encerrada como supersedida após comparação. A main vigente já contém helpers/testes de handoff e rascunho contextual, com melhorias posteriores de triagem local e validação IBGE; o merge integral da branch antiga reverteria esses avanços. Comentário de encerramento registra a evidência.
- **#571 / H5C release:** encerrada como supersedida. O HEAD antigo já é ancestral da branch de produção vigente; comparação confirmou zero commits exclusivos e 25 commits atrás do READY #610. Não requer novo deploy.
- **#574 / H5D:** encerrada como supersedida após comparação. A main contém console de sintomas/especialidades, modalidades, HomeRegionalCounts, ajuda contextual e localização mais recente; componentes/helpers/testes consultados coincidem, e os testes de Home da main são mais completos. A rota antiga não deve ser promovida.
- **#578 / H5E:** permanece aberta como base da cadeia #582. Comparação atual com a main mostra apenas diferença em `scripts/eut-browser-smoke.cjs`; o delta remove uma asserção de fallback/estado de município, portanto não transportar essa alteração enfraquecedora. Os componentes e helpers funcionais comparados já coincidem com a main.
- **#582 / R22.3:** encerrada como substituída, sem publicação. A rota `/guias` e o documento de expansão do catálogo já estão idênticos na main e na Production READY atual; o script de smoke está atualizado na main. A única diferença funcional restante era `eut-admin-manager.tsx`, que remove guardas de leitura completa/conflitos da #601/E2.1 — NO-GO. Não reintroduzir essa árvore.
- **#584 / #586:** foram fechadas por merge dentro da cadeia, não na main: #586 (H5G) foi integrada à #584 (H5F), e #584 foi integrada à #582. As branches atuais mudaram durante a conciliação; usar os HEADs atuais, não snapshots anteriores.
- **#589 / E1 e #591 / P1:** ambas estão integradas na cadeia H5G que segue empilhada até #582/#578, não integralmente na main nem no Production READY. A main contém partes coincidentes da lógica de expansão e divulgação, mas não declarar E1/P1 completas ou ativas. Transportar apenas deltas necessários depois de reconciliar a cadeia e homologar.
- **#595 / banco:** Draft, reconciliada com a main por merge de dois pais (`a2aa03753fc29e1782fedd7f3bb0af75fc519efd`), 15 commits à frente e zero atrás; 93 arquivos preservados sem sobreposição. CI, P0, OTP local e guardian passaram. Projeto Supabase oficial `Encontre um Técnico Admin` (`pqtzhctvjbfcunmrvxne`), conexão `Encontre1Tecnico`, região `sa-east-1`, PostgreSQL 17.11, organização Free; 86 migrations registradas e branch de desenvolvimento `main` em `MIGRATIONS_FAILED`. Backup lógico externo restaurável não comprovado. Não executar `db push`, `migration repair`, reset de branch, DDL ou escrita produtiva. Exigir backup abrangente e paridade de objetos antes do cutover.
- **#555 / Google Sheets R3:** Draft, reconciliada com a main vigente por merge de dois pais (`59c0be73805ae283a5b191b2abf04dc546b01d79`), 5 commits à frente e zero atrás. CI no HEAD reconciliado: `CI` e `EUT friendly error pages` SUCCESS; guardian SUCCESS. A planilha privada existente foi conferida somente por metadados/cabeçalhos e continua sem sincronização. Não criar outra planilha nem token na conversa; faltam autorização de escopos do Apps Script, revisão de retenção/corte temporal, configuração segura das propriedades e teste isolado idempotente antes de ativar.
- **#568 / protocolo do atendimento:** encerrada como substituída. A proteção do protocolo pendente está presente na main e na Production READY; a suíte atual cobre múltiplas entradas, reabertura, rejeição definitiva e retorno tardio.
- **#513 / modalidade técnica:** encerrada como substituída pelo contrato canônico `ServiceModality` (`onsite`, `bench`, `pickup_delivery`, `remote`, `hybrid`), já integrado e publicado; não reintroduzir o campo legado `technicalModality`.
- **#499 / coerência geográfica:** encerrada como substituída pelo seletor unificado de município/UF via IBGE; mudança de localidade atualiza bairro/região e os controles dependentes.
- **#479 / CRUD individual 360°:** encerrada como substituída e publicada. A1.8 e os módulos atuais preservam seleção por identidade exata para conta Auth, técnico e acervo WordPress.
- **#612:** checkpoint administrativo integrado à main; consultar `docs/admin/ADMIN_360_RELEASE_CHECKPOINT_2026-11-29.md` para A1.8 e CRM.

### Plano executivo — sete rodadas principais restantes

1. **R1 — V3, consolidação e homologação:** concluir QA autenticado de cliente/prestador; persistência, permissões e responsividade 390/768/1440; resolver perfis incompletos somente por identidade/vínculo exato. H5C/H5D e drawer/shell já consolidados não devem ser reconstruídos nem reintroduzidos por branches antigas.
2. **R2 — P2, infraestrutura de indicações:** implementar ledger e regra 3 indicações legítimas → 7 dias regionais ao indicador e 1 dia ao indicado; atribuição, expiração, idempotência, auditoria e antifraude. Depende do gate de backup e conciliação segura de #595.
3. **R3 — P3, dashboard:** exibir somente cliques/cadastros atribuídos, metas, benefícios, histórico e períodos reais; links individuais e incentivos contextuais sem métricas fictícias.
4. **R4 — E2, ativação do catálogo:** ativar as cinco famílias e 26 serviços, resolver duplicidades, confirmar leitura posterior e cobertura real; integrar busca, triagem, cadastro e administração.
5. **R5 — E3, expansão multissetorial:** ampliar eletrônicos, eletrodomésticos, climatização/refrigeração e especialidades pertinentes sem criar oferta fictícia.
6. **R6 — E4, SEO regional:** páginas completas somente para serviços ativos, com sitemap, canonical, JSON-LD, FAQs, links internos e busca contextual.
7. **R7 — P4, avaliações reais:** feedback verificável de atendimentos, prevenção de duplicidade/fraude, moderação, privacidade e valorização por mérito.

A integração Google Sheets/CRM da #555 é complementar e fica fora das sete rodadas principais. A1.8 também permanece bloqueada para produção até backup, reconciliação de migrations, DDL revisado, flag e QA autenticado.

### Regra de conclusão

Uma rodada só conta como concluída quando houver: implementação reconciliada, CI e testes direcionados aprovados, integração à main quando aplicável, publicação seletiva quando aplicável, confirmação de runtime/fluxo real e checkpoint atualizado. Não confundir PR aberta, merge, deployment READY, ativação de banco e operação autenticada.

## Atualização de execução — R5 e reconciliação paralela (29/11/2026)

- **Production READY:** `c20a6145e3c93f9004406be08befc14f6c2e2ab3` / `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`, após release seletiva da PR #477. Consentimento para slots patrocinados está publicado. Rollback: #610 `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`.
- **Verificação pública:** Home, `/tecnicos` e `/servicos` HTTP 200; nenhum erro de runtime encontrado na janela consultada de 30 minutos.
- **#595:** HEAD `d1edce352cc0201bab4c468080e743dff04c18e9`, 15 à frente/0 atrás da main `e6d474a7`; CI + P0 + OTP + guardian SUCCESS. Draft até backup lógico externo restaurável e paridade de objetos; projeto Supabase oficial `pqtzhctvjbfcunmrvxne`, conexão `Encontre1Tecnico`, Free, 86 migrations, branch de desenvolvimento `main` em `MIGRATIONS_FAILED`.
- **#555:** HEAD `5f7f4c73ef22a6e5152ef183b4c44e8e901972ce`, 5 à frente/0 atrás; CI + friendly error pages + guardian SUCCESS. Draft até OAuth, escopos, retenção e piloto sintético; nenhum contato real sincronizado.
- **Branches antigas encerradas como substituídas:** #568, #570, #513, #499 e #479. H5C/H5D, protocolo de atendimento, modalidade canônica, localidade IBGE e CRUD individual já têm implementações posteriores; não reconstruir.
- **Contagem executiva:** permanecem 7 rodadas principais no plano compartilhado. As reconciliações Git e a release R5 acima são micro-entregas dentro da primeira rodada, não redução artificial do escopo restante.
