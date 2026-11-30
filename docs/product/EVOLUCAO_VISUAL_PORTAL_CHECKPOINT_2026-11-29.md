# Encontre um Técnico — checkpoint de evolução visual e navegação

**Data:** 29/11/2026. Continuidade incremental; não reiniciar a Home nem as LPs. GitHub é fonte de verdade técnica; produção é confirmada pelos aliases oficiais e pelo SHA efetivamente READY. Desenvolver no Git, evitar consumo/filas Lovable, nunca forçar refs públicas.

## Contratos permanentes
- [Posicionamento, valorização e indicações](CONTRATO_POSICIONAMENTO_INDICACOES_E_VALORIZACAO_2026-11-29.md): portal especializado multissetorial, cliente descreve o sintoma, contato/negociação direta, receita somente do cliente, técnico gratuito, origem cadastral neutra e mérito real. Não simular avaliações, disponibilidade, cliques ou recompensas.
- [Localização automática e reutilizada](../CONTRATO_UNIVERSAL_LOCALIZACAO_AUTOMATICA.md): localidade única cidade/UF associada, preenchimento e seleção automáticos quando confiáveis, IP/geo/rede quando possível e GPS como último recurso autorizado; não confundir cidade do profissional com a do cliente.
- [Expansão técnica](EXPANSAO_CATALOGO_TECNICO_2026-11-29.md): catálogo canônico ativo; TV, celular, tablet, rádio, som, consoles, eletrônicos e impressoras. Sem inferir oferta de um serviço não ativo, sem inventar perfis.
- LP2, LP3 e LP4 congeladas. Visita ao endereço do cliente, coleta/reparo/entrega combinados ou suporte remoto; não encaminhar para residência do técnico por padrão.

## Continuidade V4.5-M2 — interação estável do diretório e perfil (30/11/2026 BRT)

- **Feito:** a candidata [#641](https://github.com/hrq16000-a11y/encontreumtecnico/pull/641) foi homologada localmente no recorte sintético 390/768/1440. A QA do HEAD anterior `e6e7149057fa5117f1e0a9f0d79627f9ab9ff3ed` (13/13 workflows históricos) demonstrou que o lift antigo deslocava o cartão -3px, o botão de serviço -5px no hover normal e -2px mesmo com reduced-motion. No tablet 768px, o botão global de voltar ao topo sobrepunha a ação independente Minha conta do perfil.
- **Correção na mesma #641** (não abrir outra candidata), HEAD `f58df66835cf7e64d7ea1a52a641b51e311e59cd`: seis arquivos no delta, `src/components/public-technician-profile.tsx`, `src/components/technician-search-card.tsx`, `src/styles.css`, `src/lib/directory-profile-motion.test.ts`, `src/components/back-to-top.tsx` e seu teste. Alvos estáticos, lift histórico fora do escopo intacto, motion restrito a ícones/avatar/marcador decorativos; corrigido breakpoint de BackToTop apenas na rota de perfil (barra própria visível até lg; botão de topo visível a partir de lg). Blob anterior de BackToTop igual no READY/main/candidata. Não alterar localização, ofertas, busca, autenticação, funil, catálogo, regras comerciais, LP2/3/4, dados ou dependências.
- **Validação:** 36/36 testes dirigidos PASS. Chromium real isolado: 4/4 cenários pós-fix (390/768/1440 reduced-motion e 1440 normal) com 0px de deslocamento do cartão/serviço, seta decorativa 3/-2 e avatar escala 1.025 no hover normal, filtro/reset, cartão → perfil sintético por toque/Enter, popup contextual com serviço e UUID sintéticos, sem link privado, overflow, erros JS ou tentativas de escrita. Após o breakpoint, 768/1440 rechecados e aprovados: CTA tablet sem sobreposição e retorno ao topo desktop preservado. As rotas temporárias de fixture e a árvore gerada não foram comitadas. Não equivale a QA do loader/preview hospedado, medição LCP ou autenticação produtiva.
- **Em andamento:** CI automático do novo HEAD; histórico de 13/13 não é resultado deste SHA. #641 permanece Draft; #635 M1 integrada (QA local 4/4 na #646), #643 M3 Draft (2/2 CI; QA local 3/3). Main consultada `9d0ff897777d2637fe12f63e6a6bba69704ad187`: mudanças paralelas pós-base M2 em admin, catálogo e docs, nenhum arquivo funcional M2 sobreposto constatado. Reconciliar docs #646 e posteriores no gate final, sem reescrever histórico. #619 com 5/5 checks e QA descartável de cursor/lotes documentada pela frente admin; #630, #616, #555, #595 e E2.2c continuam com seus próprios gates; não misturar releases.
- **Pendente/bloqueado:** confirmar CI exata, preview Vercel permitido e QA hospedada, reconciliar uma release seletiva de motion sobre READY vigente em coordenação com as demais candidatas; depois seguir serviços/cobertura e estados privados conforme sete rodadas. Último preview permanece CANCELED; HTTP 402 com retry-after 86400s registrado na #630. Alias oficial reconsultado: V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, rollback V4.1 `7caa7bda8a4c358661924ff805a4fed772cdcf84` READY. Não insistir na quota, promover main divergente ou alterar plano; publicação desta documentação não publica o runtime. Sem custo Lovable.

## Reafirmação executiva — Home oficial e navegação (30/11/2026 BRT)

- **Diretriz do proprietário:** aplicar a evolução diretamente na Home `/` e nas páginas oficiais de navegação, e **não na LP4**. LP4 R8 é referência de qualidade e permanece congelada, junto de LP2/LP3. Não recriar a plataforma, substituir a Home por LP experimental, alterar mídia/rotas/componentes exclusivos das LPs ou introduzir motor paralelo. A continuidade engloba diretório/perfis, especialidades/serviços, guias, cobertura/região e áreas autenticadas; cada superfície usa seus componentes e contratos.
- **Feito (produção):** V4.1 Home e navegação #621 e V4.2a consentimento #625 no READY `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; rollback READY `7caa7bda8a4c358661924ff805a4fed772cdcf84`. V4.5-M1 #635 integrada à main, ainda não publicada.
- **Em andamento:** M2 #641 (diretório/perfis, 13/13 workflows SUCCESS no HEAD `e6e7149057fa5117f1e0a9f0d79627f9ab9ff3ed`, Draft); M3 #643 (hub oficial `/guias`, novo HEAD `0c67cae9398d18ced05762c63becc0cd652397f6`, CI geral + legal **2/2 SUCCESS**; agora 1 runtime + 2 testes, correção da expectativa de nome acessível sem seta decorativa). Não refazer a implementação dessas PRs nem aplicar alterações na LP4.
- **QA local M3 realizada nesta continuidade:** checkout do HEAD exato `0c67cae9398d18ced05762c63becc0cd652397f6`, dependências via lockfile sem alterações, Vite + Chromium/Playwright em 390/768/1440 x 844. Requisições externas e métodos de escrita interceptados, Supabase de servidor apontado para localhost sem credenciais reais. **3/3 PASS** após aguardar hidratação: 8 cartões iniciais, pesquisa `eletronica` reduz a 1, texto de 100 caracteres produz estado vazio, reset por toque/Enter restaura 8 cartões e foco, canonical /guias e links de categoria/diretório presentes, setas sem translate/transform/transição sob reduced-motion, zero overflow horizontal, zero erros JS e zero tentativas de escrita observadas. Capturas de filtro e grade inspecionadas em mobile/tablet/desktop (fontes externas bloqueadas). Teste local não equivale à homologação do preview protegido, medição de produção/LCP, aprovação do funil ou comparação final de release; nenhum pedido/WhatsApp enviado.
- **Pendente:** QA visual real no SHA de cada candidata (390/768/1440, toque/teclado, foco, reduced-motion, navegação e desempenho), conciliação de CSS compartilhado e comparação de LPs congeladas; depois uma release seletiva coordenada sobre READY e validação pública. #630 (triagem/composer 9/9 CI, QA local parcial) continua independente e com gate autenticado; #616/#619, #555/#595 e catálogo mantêm seus próprios gates. Sem encerrar as sete rodadas executivas ou duplicar #306.
- **Bloqueio:** último pedido de preview protegido retornou HTTP 402 `api-deployments-free-per-day`, retry-after 86400s, e o preview anterior foi cancelado. Produção reconsultada e permanece READY na V4.2a; autorização de publicação não elimina quota/gates. Não insistir nem promover main divergente ou alterar plano. Publicação documental separada não exige deployment de aplicação. Sem Lovable/Max, dados reais ou alterações de banco.

## Status corrente — V4.5-M2 e M3 (29/11/2026 BRT)

Snapshot de continuidade pelo GitHub, sem reiniciar frentes. Base main consultada `fc1d1e0b961e35d52b01770ad53a8a06bfb8f6c1`; a fila [#306](https://github.com/hrq16000-a11y/encontreumtecnico/issues/306) listava 40 PRs abertas antes da micro-rodada. Este registro complementa o histórico abaixo e prevalece sobre números de checks anteriores, não substitui a consulta ao HEAD atual. As sete rodadas executivas permanecem abertas.

### Feito
- **M1 [#635](https://github.com/hrq16000-a11y/encontreumtecnico/pull/635):** integrado à main `1c5a50f4de573eab16ac9a722f9458922f5eedd1`; não publicado no domínio. Emil + Reanimate são metodologia documentada, não ferramentas/CLIs instaladas.
- **M2 [#641](https://github.com/hrq16000-a11y/encontreumtecnico/pull/641):** única candidata reconciliada de diretório/perfis (substitui #638), HEAD `e6e7149057fa5117f1e0a9f0d79627f9ab9ff3ed`, **13/13 workflows SUCCESS**, Draft. O compare da base com main posterior contém apenas docs das frentes admin/triagem; não refazer merge por cada doc-only nem reexecutar CI já verde. Nenhum deployment encontrado para esse SHA; QA visual e release pendentes.
- **M3 [#643](https://github.com/hrq16000-a11y/encontreumtecnico/pull/643):** implementado recorte independente no hub `/guias`, branch `feat/eut-v45-m3-guia-vivo-20261130`, HEAD `b7bfde26e54ea4ee17fbb8712ce8b080cd4f0947`, exatamente dois arquivos: `src/routes/guias.index.tsx` e `src/lib/guide-hub-schema.test.tsx`. O blob anterior da rota `450c1b9c9f39b6d89647e39df8a132e8592c79c4` coincide na main e no READY; as 40 PRs existentes não incluem esse caminho. Base visual histórica Home → Guias → Cobertura já documentada, sem nova comparação real nesta rodada.
- M3: filtro instantâneo de assuntos do catálogo editorial existente por nome, slug, descrição e título, tolerante a caixa/acentos; contagem acessível, vazio e limpeza com retorno de foco. Não é nova busca de técnicos, não transmite texto, não gera oferta/lead, não armazena nem usa IA. SSR mantém lista completa, ordem, CollectionPage/ItemList, breadcrumb, canonical, links, prioridades de imagens e funil já existentes. Motion local decorativo: zoom 1.025 em hover fino, setas +4px hover / +2px pressão, 150 ms ease-out, reduced-motion estático, alvo imóvel, sem animação na digitação/lista. Direção autoral precisão/orientação/confiança, sem dependências/CSS global e sem contato com o escopo M2/triagem.
- Uma regressão pequena integra o teste existente de Schema e verifica correspondência com acentos, vazio, reset e foco. CI remota da #643 disparada automaticamente (2 workflows iniciados no snapshot); sem bateria manual, reexecução ou alegação de sucesso antes da conclusão.

### Em andamento / falta
| Frente | Continuidade |
|---|---|
| #641 M2 | CI verde no SHA acima, Draft e sem preview. Aguardar ambiente permitido e QA visual 390/768/1440, toque, teclado, foco, reduced-motion. Conciliação de docs uma vez no gate final. |
| #643 M3 | Draft, mergeável na consulta; aguardar CI e QA visual real da busca editorial/filter reset, mobile, toque/teclado, reduced-motion, textos longos e preservação SSR/SEO/performance. Não promover antes dos gates; reunir motion aprovado em release seletiva sobre READY vigente, sem duplicar release. |
| #630 triagem | Head `5795891d368677e4c75a00d7c1ba60318672190d`, 9/9 CI históricos, pronta para revisão; preview e QA autenticada admin continuam gates. H4C/#555 **separada e desativada**, não é chamada pela #630. Verificar descrição da PR e checkpoint de triagem atual. |
| #616 / #619 | Mesmos PRs reconciliados, QA e persistência autenticada pendentes; não alterar seus arquivos. |
| #555 / #595 | Draft e bloqueadas para ativação/migração: OAuth mínimo/retensão/lease/piloto sintético e backup com restauração/paridade, respectivamente. E2.2 26 propostas seguem sem ativação. |
| M4 | Estados transacionais e privados/admin só após homologação funcional, preservar frentes e não adicionar nova fila. |

### Publicação e coordenação
- Production READY revalidado: `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, quatro aliases oficiais confirmados e `aliasError: null`. Rollback READY `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`. Último preview da antiga M2 CANCELED, tentativa #630 reportou HTTP 402 quota diária; não criar repetidamente previews, mudar plano/equipe, alterá-lo por atalho ou promover main integral. **Não houve nova publicação da aplicação.**
- Este adendo documental fica separado da candidata runtime e, ao ser integrado, não exige deployment. Atualizar somente a mudança de estado, conferir os PRs e o SHA exato no próximo ciclo. Não duplicar o quadro #306, não mover/desativar ramos alheios. LP2/LP3/LP4, banco, RLS, DNS, regras comerciais e dados preservados; somente GitHub, sem Work/Lovable/Max ou custo novo.
 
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
- **#578 / H5E:** encerrada como substituída. Comparação direta com main e Production READY encontrou apenas divergência no `scripts/eut-browser-smoke.cjs`; os módulos funcionais de cobertura, IBGE, proximidade, localidade, triagem e busca coincidem. A diferença exclusiva enfraquecia o smoke e não deve ser transportada.
- **#582 / R22.3:** encerrada como substituída, sem publicação. `/guias` e o documento de expansão do catálogo já estão idênticos na main e na Production READY; o script de smoke está atualizado na main. A única diferença funcional restante era `eut-admin-manager.tsx`, que remove guardas de leitura completa/conflitos da #601/E2.1 — NO-GO. Não reintroduzir essa árvore.
- **#584 / #586:** foram fechadas por merge dentro da cadeia, não na main: #586 (H5G) foi integrada à #584 (H5F), e #584 foi integrada à #582. As branches atuais mudaram durante a conciliação; usar os HEADs atuais, não snapshots anteriores.
- **#589 / E1 e #591 / P1:** ambas estão integradas na cadeia H5G que segue empilhada até #582/#578, não integralmente na main nem no Production READY. A main contém partes coincidentes da lógica de expansão e divulgação, mas não declarar E1/P1 completas ou ativas. Transportar apenas deltas necessários depois de reconciliar a cadeia e homologar.
- **#595 / banco:** Draft, reconciliada com a main `e6d474a7` por merge de dois pais (HEAD `d1edce352cc0201bab4c468080e743dff04c18e9`), 15 commits à frente e zero atrás; 93 arquivos preservados sem sobreposição. CI, P0, OTP local e guardian SUCCESS. Leitura read-only confirmou 86/86 versões aplicadas com arquivo SQL correspondente; 91 arquivos no total e cinco baselines ainda não aplicadas. Projeto Supabase oficial `Encontre um Técnico Admin` (`pqtzhctvjbfcunmrvxne`), conexão `Encontre1Tecnico`, região `sa-east-1`, PostgreSQL 17.11, organização Free; branch de desenvolvimento `main` em `MIGRATIONS_FAILED`. Backup lógico externo restaurável não comprovado. Não executar `db push`, `migration repair`, reset de branch, DDL ou escrita produtiva.
- **#555 / Google Sheets R3:** Draft, reconciliada com a main `e6d474a7` por merge de dois pais (HEAD `5f7f4c73ef22a6e5152ef183b4c44e8e901972ce`), 5 commits à frente e zero atrás. CI, friendly error pages e guardian SUCCESS. A planilha privada continua sem sincronização real; faltam autorização/escopos OAuth do Apps Script, revisão de retenção/corte temporal, configuração segura e piloto sintético idempotente. Nenhum contato real foi transferido.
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


## Continuidade visual integrada — LP4 como referência, Home e portal oficial (29/11/2026)

**Diretriz do proprietário:** aproveitar a ordem original e complementar da LP4 na evolução da Home e da experiência geral do Encontre um Técnico, em conciliação com todas as frentes paralelas. A referência integral permanece em [LP4_HOME_EXPERIMENTAL.md](../LP4_HOME_EXPERIMENTAL.md), inclusive a arquitetura, 14 intenções de conteúdo e roadmap histórico. Este adendo é a ponte operacional, não outro projeto, painel, backlog independente, reinício do mockup ou autorização de promoção.

### Reconciliação factual desta sessão

- Main observada antes da documentação: `e6d474a78fc5b81f29776df2b89bbe3cf0399de4`; Production READY `c20a6145e3c93f9004406be08befc14f6c2e2ab3`, deployment `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`, branch `release/eut-prod-baseline-lp2-20261129`; os quatro aliases oficiais constam no deployment, e www.encontreumtecnico.com.br foi consultado novamente. A release posterior à #610 transportou o gate de consentimento publicitário #477; preservar essa proteção. Rollback anterior `16ef61b4a1ed65bc8520243b33bc9645d2dd748f` / `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt` permanece READY.
- Comparação remota desses SHAs: main divergente (280 commits à frente / 7 atrás, 174 caminhos retornados pela comparação); não promover main integral. `lovable-editor` em `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`, o READY anterior, não no SHA atual. Não afirmar paridade do editor; sincronização fica na frente responsável, por fast-forward seguro após reconferir bases, sem executar fila, Max ou créditos.
- LP4 R1–R8 historicamente publicadas; R5 #545, R6 #552 (triagem determinística, alternativa sem IA paga), R7 #560 (funil contextual) e R8 #564 (digest editorial, custos e SEO experimental). Merge final R8 `d6ab649f1a636acd8ae2555872254d288bc17ac3`, release `0362e0a57f7b1d0264ee4ffec601758d9682c60c`. A restauração seletiva #569 foi publicada após omissão concorrente de R8. Conferência de blob SHA: todos os dez caminhos não documentais do diff #564 coincidem entre a release R8, main e Production atuais. O índice oficial, HomeRegionalCounts, shell/nav admin e rotas LP2/LP3 consultadas também coincidem entre main e Production. Não equivale a provar a igualdade de toda a árvore ou todos os serviços compartilhados.
- Smoke HTTP no domínio oficial: /, /lp2, /lp3, /lp4, /tecnicos, /guias e /sitemaps/base.xml 200; canonicals próprios nas páginas, LP3 index/follow, LP4 noindex/follow e ausente do sitemap base; HTML LP4 contém o CTA de prévia regional. Este smoke não prova resultados positivos de cobertura, envio de assistência, Auth, performance ou QA visual real. R8 é o checkpoint congelado. R9/R10 foram canceladas **como rodadas exclusivas** da LP4; transferir seus princípios e gates à evolução oficial sem reabrir a LP4 ou reivindicar 10/10 concluídas.
- Home oficial #576 integrada `689b0c1ff8bf6762bdb17350050c20a2a708e874`, rota atual confirmada tanto em main quanto em Production. [Contrato da Home](../HOME_OFICIAL_REFORMULACAO_2026-11-29.md): console de sintomas e busca direta, grade de especialidades, modalidades, perfis/cobertura real, orientação, FAQ e redução de redundâncias. H5C/H5D já substituídas conforme #613; não reconstruir. #605/#606 e #610 já introduziram a navegação/shell e drawer administrativo; não criar outro shell/admin. #599 V3.1 publicou filtro de completude; QA autenticado ainda não confirmado. #578 / #582, #595 e #555 continuam em frentes próprias; verificar status e HEAD antes de qualquer ação, sem assumir conclusão com base neste registro. #613 já define as sete rodadas principais remanescentes; este adendo não renumera nem acrescenta uma fila paralela.

### Aplicação do repertório LP4 às superfícies oficiais (preservar a implementação atual)

| Intenção da ordem LP4 | Superfície canônica oficial / continuidade visual |
|---|---|
| 1 Header e 2 hero | / e shell público: manter console de sintomas/linguagem natural, busca direta e seleção canônica; localização única visível, corrigível e sugerida conforme contrato universal, auto-seleção apenas inequívoca. Revisar hierarquia e passos redundantes, não recriar ProblemAssistant, autocomplete ou localização. |
| 3 confiança e 4 especialidades | /, /servicos e diretório: dar protagonismo à negociação direta, cadastro técnico gratuito e contato protegido; catálogo ativo, Lucide, ícones/imagens próprios, grade editorial útil e não repetitiva; sem avaliações, disponibilidade, contagem ou notificações fictícias. |
| 5 sintomas, 6 modalidades e 7 profissionais | /, /tecnicos, perfis e guias: descoberta pelo problema, orientação fundamentada, visita no endereço do cliente/suporte remoto/coleta-reparo-entrega combinados. Elegibilidade e ordenação antes da paginação, distinguir cidade-base, cobertura declarada e alternativas não confirmadas; ativação E2–E4, não inferir oferta. |
| 8 assistente e 9 preços | Reusar IA server-side, taxonomia, conteúdos, fallback local e controles de privacidade/custos já existentes; IA somente quando autorizada e explicitamente acionada. Guias e faixas de preço somente com fontes verificáveis; separar serviço, diagnóstico, deslocamento, peças e tarifa vigente de conveniência do cliente. Não alterar checkout, preços, cobrança, regras ou expor dados privados. |
| 10 jornada, 11 conhecimento e 13 FAQ | /, /como-funciona, /guias, páginas de categorias/cidades e /faq: uma orientação curta, links de contexto úteis, conteúdo real sem duplicação; SEO e JSON-LD conforme contrato R21–R30 e conteúdo visível. Não confundir indexação oficial com LP4 noindex; não prometer pesquisa/rich results. |
| 12 comunidade | / e áreas autenticadas: recrutamento único, convite/perfil compartilhável, cadastro gratuito, incentivos e métricas reais somente após gates P2/P3/P4. Não anunciar benefícios ainda não ativados ou provas de atendimento não verificadas. |
| 14 rodapé | Shell público: navegação contextual, marca própria, termos e privacidade; não incluir faixas promocionais de e-mail/endereço/cidade da operação ou Ping Soluções. Preservar identificação legal obrigatória, consentimento de publicidade e rotas/SEO; mudanças jurídicas em frente específica. |
| Motor contextual, mobile e qualidade transversal | CTAs no fluxo canônico (modal/sheet acessíveis); origem/UTM sanitizadas, etapa, scroll, problema/categoria, localidade/modo confirmados, rascunho, edição e consentimento explícito; não repetir perguntas nem simular sucesso. Nas áreas cliente/prestador/admin usar seus shells, rotas, permissões, feedback de operações reais e componentes existentes, sem trazer header/footer comercial nem alterar Auth/RLS. |

### Direção visual oficial e micro-rodadas transversais

- **Console Técnico de Precisão como referência**, não cópia integral da LP4: 50% marketplace premium, 35% descoberta/triagem inteligente, 15% conhecimento tecnológico/editorial. Identidade própria com marinho/ciano quando compatível, contraste adequado, tipografia legível, fotografia técnica autorizada e útil, Lucide, hierarquia, composição assimétrica/bento somente quando funcional, espaçamento consistente. Adaptar a tokens e identidade oficiais existentes; evitar impor CSS LP4 ou reset global, copiar layout/ativos proprietários, excesso de gradientes, carrosséis e cartões redundantes. Aplicar [Anti Generic Experience](../skills/ANTI_GENERIC_EXPERIENCE.md) e [Emil Design Engineering](../skills/EMIL_DESIGN_ENGINEERING.md), com TasteSkill, Transitions.dev e React Bits como referências conceituais já documentadas. Nenhuma instalação externa automática.
- **V-A — Home oficial:** inspecionar apenas o delta do estado publicado e identificar lacunas reais de acabamento/respiração/compreensão de busca, localização, modalidades, cobertura, prova/CTA e navegação. Uma micro-PR por melhoria mensurável; respeitar a #576 e demais evoluções, sem copiar LP4 ou reformular o motor. Priorizar mobile e ação sobre mídia. Não editar runtime neste adendo.
- **V-B — superfícies públicas:** após V-A, evoluir diretório, cards/perfis, categorias, páginas regionais, guias, custos/faq e onboarding quando a frente funcional correspondente permitir. Manter filtros, URLs, SSR, canonical, sitemap, ranking, elegibilidade, privacidade, publicidade consentida, links e regras comerciais. Não duplicar E3/E4, SEO, H5E/H5G ou recomendar catálogo inativo.
- **V-C — superfícies privadas:** V3 e Admin 360 são frentes existentes; aplicar qualidade aos shells publicados, navegação, tabela, estados de carregamento/erro/vazio, formulários, ações e bottom sheets do cliente/prestador/admin, sem modificar identidade, permissões, schema ou CRUD fora da frente responsável. Homologação autorizada em ambiente sintético isolado; sem conta, lead ou escrita fictícia em produção. P2/P3/P4 dependem de persistência e gates de banco, não antecipar indicadores.
- **V-D — motion e homologação (princípios históricos R9/R10):** cada mudança justificar frequência, duração/easing, finalidade, fallback e impacto; feedback de toque/foco, transições breves, skeletons de dimensão estável, nada que capture foco ou rode em loop. Reduced-motion, teclado, contraste, Escape, Tab/Shift+Tab, restauração de foco e rascunho, teclado virtual, consentimento, barra inferior exclusiva da superfície oficial apenas se reduzir fricção sem sobreposição, safe area e ausência de overflow. QA Chromium real 390/768/1440 (320 extremo, breakpoint e texto longo quando aplicável), SSR/404/SEO, links e privacidade. Medir LCP <=2,5 s, CLS <=0,1 e INP <=200 ms quando método real/comparável permitir; registrar métricas ausentes, não confundir build/teste DOM/READY com performance ou homologação. Não promover nem indexar LP4.
- V-A a V-D são **recortes de qualidade** subordinados às sete rodadas principais já registradas, não quatro novas rodadas independentes, não tarefas duplicadas, nem declaração de implementação. Prioridade transversal: Home pública e busca; depois superfícies oficiais de descoberta, perfil e conteúdo; em paralelo somente as frentes privadas já delimitadas. O próximo executor deve primeiro consultar #306, PRs e contratos, identificar qual recorte ainda não foi homologado e escolher a menor mudança útil sem tocar nos arquivos reservados por outra frente.

### Governança e aceitação para todos os chats

- Antes de cada micro-rodada registrar a base main/Production/rollback atual, PRs recentes/abertas e caminhos de trabalho; comparar deltas e respeitar propriedade de escopo. Se outro chat já resolveu, registrar SHA, evidência e pular. Se houver sobreposição em shell, CSS compartilhado, rota, catálogo, funil ou SEO, reconciliar sem substituir o trabalho de outro chat. GitHub e a fila #306 já existente são a coordenação comum; não criar outro painel.
- **LP2, LP3, LP4 e respectivos assets permanecem congelados**; não mover CSS/recursos de uma LP para a raiz nem copiar seu componente inteiro. A direção LP4 não é autorização de regressão ou promoção. Mudanças na Home oficial e demais rotas são micro-rodadas próprias, com preimagens verificadas, gate e evidência de isolamento. Não modificar dados reais, Auth/RLS, banco/migrations, DNS, pagamentos, integrações, publicidade/consentimento ou regras comerciais por uma tarefa visual.
- Reutilizar contratos [Descoberta e Triagem](../CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md), [Atendimento e CRM](../CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md), [SEO e Conhecimento](../CONTRATO_SEO_CONHECIMENTO_IA.md), [Localização](../CONTRATO_UNIVERSAL_LOCALIZACAO_AUTOMATICA.md), [Referências competitivas](../CONTRATO_REFERENCIAS_COMPETITIVAS.md) e [Navegação privada](NAVEGACAO_PAINEL_CLIENTE_PRESTADOR_2026-11-29.md). A regra universal de localização posterior prevalece sobre instruções históricas de GPS, sem contornar permissão. Respeitar o contrato do consentimento publicitário publicado.
- Uma PR curta e rastreável, diff/CI do SHA exato, regressões pertinentes, deploy apenas quando runtime exigir e base atual continuar segura, release isolada sem promover main divergente, alias/QA HTTP e rollback READY; se o GO falhar, registrar NO-GO. Sem Lovable, fila, Max, custos novos, dados de QA em produção ou reabrir LPs. Documentar estado planejado, implementado, testado, integrado, publicado e homologado separadamente.
- Próxima ação objetiva: reconferir o checkpoint atual e os donos das frentes; verificar o recorte V-A da Home publicada (390/768/1440, busca/sintoma/localidade, ajuda, visual e consentimento sem regressão) e fazer somente uma melhoria residual comprovada. Se a Home já estiver adequada no escopo, seguir V-B ou V-C conforme os gates existentes; sem recontar R1–R8 ou repetir auditoria geral. Relatório por rodada deve informar escopo, arquivos, PR/SHA, testes, status/alias/deploy e rollback quando houver, bloqueios, próximos passos e contagem real das sete rodadas principais.

**Limites desta alteração:** documental, sem código, deploy, mudança de alias, banco, QA real autenticada ou sincronização do editor. Não alegar que toda a plataforma está homologada; o checkpoint técnico e os gates pendentes continuam válidos.

## Atualização de execução — R5 e reconciliação paralela (29/11/2026)

- **Production READY:** `c20a6145e3c93f9004406be08befc14f6c2e2ab3` / `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`, após release seletiva da PR #477. Consentimento para slots patrocinados está publicado. Rollback: #610 `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`.
- **Verificação pública:** Home, `/tecnicos` e `/servicos` HTTP 200; nenhum erro de runtime encontrado na janela consultada de 30 minutos.
- **#595:** HEAD `d1edce352cc0201bab4c468080e743dff04c18e9`, 15 à frente/0 atrás da main `e6d474a7`; CI + P0 + OTP + guardian SUCCESS. Draft até backup lógico externo restaurável e paridade de objetos; projeto Supabase oficial `pqtzhctvjbfcunmrvxne`, conexão `Encontre1Tecnico`, Free, 86 migrations, branch de desenvolvimento `main` em `MIGRATIONS_FAILED`.
- **#555:** HEAD `5f7f4c73ef22a6e5152ef183b4c44e8e901972ce`, 5 à frente/0 atrás; CI + friendly error pages + guardian SUCCESS. Draft até OAuth, escopos, retenção e piloto sintético; nenhum contato real sincronizado.
- **Branches antigas encerradas como substituídas:** #568, #570, #513, #499 e #479. H5C/H5D, protocolo de atendimento, modalidade canônica, localidade IBGE e CRUD individual já têm implementações posteriores; não reconstruir.
- **Contagem executiva:** permanecem 7 rodadas principais no plano compartilhado. As reconciliações Git e a release R5 acima são micro-entregas dentro da primeira rodada, não redução artificial do escopo restante.
- **#578 e #582:** encerradas como substituídas; nenhuma release adicional necessária. H5E e o hub `/guias` já estão presentes em versões posteriores; a diferença residual da #578 enfraquecia smoke e a da #582 removia guardas E2.1.
- **R4 / E2.1 — catálogo:** leitura somente leitura confirmou 10 categorias ativas no banco. Das seis famílias previstas na expansão (26 serviços), apenas `impressoras` existe, com 2 serviços ativos; as cinco novas famílias não existem. Estado atual: 2/26 serviços ativos, 24/26 pendentes. Não executar DDL/ativação; preservar as guardas `completeCatalogSnapshot` e `expansionReadiness` da #601.



## Atualização operacional — R1/V3 e conciliação da produção (29/11/2026, 23:00 UTC)

### Referências atuais confirmadas
- **Main:** `5c0ae7c2140291e903c281e7c3afb7d114d1b1cf`.
- **Production READY #477:** `c20a6145e3c93f9004406be08befc14f6c2e2ab3`, deployment `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`. Aliases oficiais .com e .com.br conferidos; `aliasError: null`.
- **Rollback:** READY #610, SHA `16ef61b4a1ed65bc8520243b33bc9645d2dd748f`, deployment `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`.
- **lovable-editor:** fast-forward seguro concluído de #610 para #477; branch agora aponta exatamente para `c20a6145e3c93f9004406be08befc14f6c2e2ab3`. Nenhuma fila Lovable executada.
- **#613:** checkpoint transversal integrado à main; CI #952 SUCCESS; merge `d6a00a55bf08785d0e9c1a6d07ddcfa8bce33e81`.

### Conciliação das PRs paralelas
- **#570, #571 e #574:** encerradas como supersedidas após comparação dos blobs/commits. As versões mais novas de H5C/H5D já estão na main/produção; não reabrir nem reaplicar branches antigas.
- **#578 e #582:** encerradas como substituídas, sem merge/publicação. `/guias` e o conteúdo editorial já estão presentes. A única diferença funcional residual da #582 removia as guardas `completeCatalogSnapshot`, `expansionReadiness` e verificações de conflito da E2.1; não transportar esse arquivo.
- **#584 e #586:** merges internos na cadeia antiga, sem promoção à main; não reconstruir a cadeia já substituída.

### R1 — V3: transporte seletivo de UX privada
- Comparação exata de blobs: Home oficial, triagem principal, contagem regional, diretório público, perfil público e shell administrativo são idênticos entre main e Production READY #477.
- As diferenças funcionais selecionadas concentram-se em `area-cliente.tsx` e `area-tecnico.tsx`.
- **PR #616:** `release(v3): corrigir contexto e acessibilidade nas áreas privadas`, branch `release/eut-v3-private-ux-safe-20261129-01`, HEAD `00a27a38987277c3c128deb81bf7d7e6443771cf`, baseada diretamente no READY #477. Oito arquivos; somente limpeza de técnico-alvo quando cidade/UF muda, UF correta no seletor, foco de validação no wizard e seleção em lote restrita aos serviços visíveis, com testes.
- **CI:** 19/19 workflows SUCCESS no HEAD exato. **Codex review:** concluída sem findings maiores. CodeRabbit foi acionado e sua revisão incremental estava em andamento no último checkpoint.
- **Preview Vercel:** tentativa de preview foi cancelada pela configuração existente `Ignored Build Step` (`dpl_5wY3PTo75QGdZDGL6AzagtKSz9Fh`, CANCELED). Não forcei build nem alterei configuração do projeto.
- **Estado:** PR #616 pronta para revisão, não mergeada nem publicada. A homologação autenticada/visual das áreas privadas permanece pendente; não declarar V3 concluída. Não inclui componentes com RPC/migration novas, SQL, RLS, Auth, dados ou alterações de negócio.

### Banco, CRM e catálogo — gates preservados
- **#595:** HEAD `e259bce3dc01aab76b2a1d4232721e3c0e73e4a0`, 18 commits à frente e zero atrás da main; CI, P0 e OTP local SUCCESS. A branch preserva 93 arquivos de migration/QA. Leitura anterior confirmou 86/86 versões remotas com arquivo correspondente e cinco baselines ainda não aplicadas. Projeto Supabase oficial `pqtzhctvjbfcunmrvxne`, plano Free, branch `main` em `MIGRATIONS_FAILED`; backup externo restaurável e prova de restore não comprovados. **NO-GO** para `db push`, `migration repair`, DDL, reset ou escrita produtiva.
- **#555:** HEAD `a4cd0a52b0b1c57cf8b838ff8cd7bdd95a581b63`, 8 commits à frente e zero atrás da main; CI e friendly error pages SUCCESS. Continua Draft e sem sincronização real. Faltam OAuth/escopos Apps Script, retenção/corte temporal e piloto sintético idempotente. Nenhum contato real foi transferido.
- **E2.1 / catálogo:** snapshot read-only mais recente documentado: 10 categorias ativas; somente Impressoras ativa entre as seis famílias propostas, com 2/26 serviços ativos e 24/26 pendentes. Não ativar sem autorização operacional e releitura segura; preservar `completeCatalogSnapshot` e `expansionReadiness`.

### Contagem executiva
As **sete rodadas principais permanecem abertas**. R1 segue em andamento até homologação autenticada e decisão de publicação; R2–R7 continuam conforme o plano já enumerado. Micro-PRs, merges documentais e releases R5 não reduzem artificialmente essa contagem. Main e produção permanecem intencionalmente divergentes; nunca promover a main inteira.


## Revisão incremental da V3 — correções de acessibilidade e localidade (29/11/2026)

- PR #616 recebeu revisão CodeRabbit após o HEAD `00a27a38987277c3c128deb81bf7d7e6443771cf`. Foram confirmados dois apontamentos minor e corrigidos sem ampliar o escopo:
  1. `area-cliente.tsx`: UF escolhida pelo cliente passa a ser mantida em estado local do pedido nos handlers automático e manual, antes da tentativa de persistência da sessão. Falha de storage não faz o seletor/`ClientTechnicianPicker` reutilizar UF antiga para município homônimo.
  2. `area-tecnico.tsx`: o `aria-label` do botão de seleção em lote passa a refletir a ação visível (“Marcar exibidos” ou “Desmarcar exibidos”) e a categoria.
- Novo HEAD da candidata: `2d1f86e43b67d6e92730fe680a297ba8f783b875`.
- Os 19 workflows foram disparados novamente no HEAD corrigido; todos estavam em execução no momento do registro. Codex e CodeRabbit foram solicitados a revisar o novo HEAD.
- Nenhuma alteração de SQL, Supabase, RLS, Auth, RPC, dados, regras comerciais ou produção.
- A tentativa de preview anterior continua cancelada pelo `Ignored Build Step`; nenhuma configuração foi forçada ou alterada. A homologação visual autenticada permanece pendente. A PR #616 segue isolada sobre o Production READY #477 e não deve ser promovida antes desse gate.


## Resultado dos gates V3 após correções (29/11/2026)

- HEAD avaliado: `2d1f86e43b67d6e92730fe680a297ba8f783b875`.
- **19/19 workflows SUCCESS**, incluindo CI, auth gate, localização do técnico, localização/IP/privacidade, triagem para pedido do cliente, seleção de serviços, pedidos diretos, presença, privacidade de contato e regressões de navegação.
- Os dois threads CodeRabbit foram marcados como resolvidos pelo próprio bot, com referência aos commits `f440d32`–`2d1f86e`. A nova solicitação de review foi rate-limited; não foi registrada segunda revisão. Isso não desfaz a resolução dos dois comentários originais.
- A candidata permanece aberta e isolada sobre o baseline de produção #477. Não houve merge nem deploy.
- O preview Vercel continua cancelado por `Ignored Build Step`; não forçar build nem alterar configuração. A homologação visual autenticada em 390/768/1440 continua como único gate de experiência pendente para esta candidata. HTTP 200 das rotas não substitui essa validação.

## V4.1 — Home oficial e navegação pública compartilhada (29/11/2026)

- Base main verificada: `a49dd0ee174f73d8e953c6ac1c0a67cac3a69e94`; Production READY `c20a6145e3c93f9004406be08befc14f6c2e2ab3` / `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP`; rollback #610 `dpl_GSUdGrWzo584CLc8CuLZWgYmkwUt`. Os blobs de Home oficial e SiteHeader coincidiam entre main e READY. #616 e #619 são candidatas independentes de UX privada/admin; #595 e #555 seguem em suas frentes, sem interferência.
- Baseline visual real: Home e /servicos abertas em navegador, navegação por link concluída; a Home apresenta console de sintomas e localização aproximada, e o header desktop concentra Início/Serviços/Como funciona. Guias e cobertura estavam disponíveis no rodapé, mas ausentes do menu principal. A primeira dobra é extensa.
- Direção de arte: **precisão, orientação, confiança**; manter identidade navy/brand-glow, fotografia real, hierarquia do console e CTA principal. Refinar a densidade da primeira dobra em mobile e oferecer caminhos diretos a conhecimento e cobertura, sem acrescentar nova biblioteca, efeitos ornamentais, contagem fictícia ou duplicar funis.
- Candidata: Home com tipografia/ritmo mobile compactos e links acessíveis para diretório nacional e guias; header oficial com Guias e Cobertura, menu compacto até 1279px, área rolável para alturas reduzidas, retorno de foco por Escape e links Início com correspondência exata. Motion por feedback breve, sem `transition: all`. LP2, LP3, LP4, Home2 e admin usam shell próprio; não editar seus arquivos ou componentes.
- Testes de regressão atualizados para destinos, retorno de foco e links da Home. **Validação pendente:** CI no SHA exato, build, responsividade/interação visual 390/768/1440, teclado, reduced-motion e QA das rotas públicas renderizadas; sem homologação fictícia. Não publicar antes dos gates e não promover main divergente. Revalidar base READY/rollback e conciliar com #616/#619 antes de eventual release seletiva.
- Continuidade: V4.2 diretório/perfis e estados de navegação; V4.3 serviços, cobertura, guias e páginas regionais/editoriais; V4.4 autenticação/cliente/técnico/admin em conciliação com as PRs existentes; V4.5 acabamento responsivo, acessibilidade e regressão integrada. São micro-entregas do checkpoint, não novas rodadas principais ou outro painel. As sete rodadas executivas anteriores continuam abertas.

### Encerramento V4.1 — integrado, publicado e conciliado (29/11/2026)

**Feito**
- #620 integrada à main `1d4641d69c03937238acb106fda2a620a1d5dfa8`; durante a rodada main avançou exclusivamente em AGENTS.md (`dd0b7424`), alteração preservada sem sobreposição. HEAD funcional `79cff8f5d5812e5057f6036c2275e5a80e4a4c5a`: [CI #998](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46324161080) com 14/14 workflows aplicáveis, 1.337 testes/237 arquivos e build SUCCESS; 20 testes dirigidos e TypeScript locais aprovados.
- #621 release seletiva: apenas 4 arquivos, 2 de runtime (Home/SiteHeader) e 2 de regressão; HEAD `f9abf86b033a411249e16a31b4bac59b43f05e63`, [CI #1001](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46324718846), 14/14 workflows, 1.229 testes/219 arquivos e build SUCCESS. 20 testes locais, TypeScript e Chromium repetidos na árvore de release em 390/768/1024/1280/1440: menu, links Guias/Cobertura, Escape/foco, Home → Guias; zero overflow/pageerror. Backend isolado, recursos HTTP externos bloqueados, reduced-motion ativo; não equivale a QA autenticada.
- **Production READY:** `7caa7bda8a4c358661924ff805a4fed772cdcf84`, deployment `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`; merge #621 com árvore idêntica à candidata aprovada, zero arquivos diferentes. Aliases .com/.com.br conferidos, aliasError null. Rollback anterior `c20a6145` / `dpl_62ZL2RR1bGAFhMzU5K3yUvT4oUFP` READY.
- QA real no domínio .com.br: novo menu e atalhos presentes, navegação Home → Guias → Cobertura → Início e conteúdos renderizados. 14 rotas HTTP 200 (Home, técnicos, serviços, guias, cobertura, como funciona, LP2/3/4, entrar, áreas cliente/técnico, admin, sitemap), 404 legítima. Acesso anônimo não prova operações privadas.
- `lovable-editor` sincronizada por fast-forward e conferida no mesmo SHA de produção; sem fila Lovable/Max, zero créditos. Não afirmar preview interno renderizado. LPs congeladas, dados, RLS, preços, consentimento e funis preservados; sem SQL/alteração de banco.

**Em andamento / conciliação**
- #616 (V3 UX privada) e #619 (paginação Admin 360°) mantêm seus escopos, branches e gate de homologação autenticada; #621 não incorpora essas alterações. Como a base READY avançou, transportar somente diferenças elegíveis sobre o novo READY, não publicar seus HEADs antigos nem fechar as PRs por presunção.
- #595 banco e #555 Sheets continuam frentes separadas, sem ativação/alteração de dados nesta rodada.

**Pendente / prioridade**
1. V4.2a (P0 UX): aviso de cookies inicial ainda cobre parcialmente a ação de triagem no mobile, lacuna já documentada em 27/11. Corrigir convivência com a busca e navegação, preservar texto, rejeição/aceitação/personalização e comportamento de consentimento; confirmar inclusive telas de menor altura.
2. V4.2b: diretório, perfis, filtros e estados vazios; aplicar apenas correções demonstradas, preservar privacidade e handoff. V4.3: serviços, cobertura, guias, páginas regionais e editoriais; harmonizar hierarquia, navegação contextual, acessibilidade e CTAs sem duplicar funil. V4.4: autenticação, cliente/técnico/admin em conciliação com #616/#619; QA 390/768/1440 autorizada. V4.5: acabamento responsivo integrado, teclado, reduced-motion, estabilidade e regressão visual/SEO.
3. As **sete rodadas executivas** anteriores seguem abertas; V4.1 concluída é micro-entrega visual transversal, não encerramento de uma rodada funcional. Quatro microfrentes V4.2–V4.5 ainda por concluir (V4.2 subdividida pela prioridade de consentimento). Gate de catálogo, indicação, feedback e banco permanece conforme checkpoint anterior.

**Próxima ação objetiva:** iniciar V4.2a em branch isolada a partir da main atual, com comparação do aviso de consentimento na Home e nas demais rotas compartilhadas, incluindo mobile de baixa altura. Sem alteração de regra comercial, LGPD ou LP congelada; publicação seletiva após testes.


## Checkpoint de conciliação entre chats — 29/11/2026 (segunda verificação pós-V4.1)

Este delta complementa o encerramento V4.1 e o [roteiro Admin 360](../admin/ROTEIRO_EVOLUCAO_360_2026-11-29.md). O quadro comum permanece a [fila #306](https://github.com/hrq16000-a11y/encontreumtecnico/issues/306); não duplicar backlog, PRs ou o painel. Os estados abaixo foram consultados diretamente em GitHub e Vercel.

### Feito e publicado

- **Produção vigente:** alias `www.encontreumtecnico.com.br` confirmado diretamente no Vercel, READY `7caa7bda8a4c358661924ff805a4fed772cdcf84` ([deployment](https://vercel.com/msolus/encontreumtecnico/72PbMyseoJuxGSbUV7r8xCtMoS1L)), aliasError nulo, domínios oficiais .com/.com.br. `lovable-editor` e a branch oficial de release coincidiam com esse SHA; não foi verificada a interface interna do editor. Rollback anterior READY `c20a6145e3c93f9004406be08befc14f6c2e2ab3` ([deployment](https://vercel.com/msolus/encontreumtecnico/62ZL2RR1bGAFhMzU5K3yUvT4oUFP)), elegível a rollback. V4.1 não deve ser substituída por candidata sobre o baseline #477.
- **Main observada:** `e3a703d7a90c64f8dbe7e3c41f0d41d0c1888251`, inclui o checkpoint paralelo #619/#595, contrato de continuidade e V4.1. A correção #618 de paginação administrativa já integrada foi acidentalmente revertida nos diffs dos drafts #595 e #555: ambos eliminavam 67 linhas com três regressões, a regra do contrato e o reinício de cursores. Isso não pertencia a nenhum dos dois escopos.
- **Conciliação efetivamente realizada:** branches atualizadas por fast-forward/merge com lease dos HEADs observados, sem force push. Os três arquivos administrativos foram restaurados aos blobs exatos da main nas duas candidatas. #555 incorporou a main observada, preservando seus sete arquivos próprios; #595 preservou sua árvore de migration/QA e recebeu somente a correção de escopo. #616 incorporou os quatro arquivos disjuntos de V4.1 por merge normal, preservando integralmente seu próprio diff. Comparações dos commits antes e depois confirmaram esses limites; não houve DDL, alteração de dados, merge de release ou deploy.

### Em andamento (novos HEADs, checks no SHA exato)

| Frente | Estado e evidência | Próxima validação / bloqueio |
| --- | --- | --- |
| [#616 UX privada V3](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616) | `ca601f250ed69ea2b47b1e4baf7035beea90c7e2`; 4 commits à frente e 0 atrás do READY V4.1; 8 arquivos exclusivos do recorte privado. Os 19 workflows do HEAD anterior `2d1f86e` tiveram SUCCESS; 19 novos workflows disparados ([CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46329004616)), ainda em execução/queue no checkpoint. | Aguardar checks do novo SHA, preview autorizado e QA autenticada 390/768/1440. Preview anterior cancelado por Ignored Build Step. Não alterar a configuração global nem publicar candidata velha. |
| [#619 Admin 360°](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619) | `33671861291aba51778e9fe82e7725d53c73ea93`, já conciliada por outra frente com V4.1; 2 arquivos / 2 commits à frente / 0 atrás; [CI #1007](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46327458379) SUCCESS. Preservar o harness sintético 390/768/1440 e seus resultados, sem confundi-los com sessão real. | HOLD: autenticação real autorizada, roles, paginação, busca, filtros, fichas e acessibilidade; depois release seletiva coordenada com #616. Não refazer shell/drawer publicados. |
| [#595 A1.9 banco](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595) | `d064780f13e623886d5c324c844061be8fa76e32`, Draft; removeu três deltas indevidos e manteve 93 arquivos escopados no diff da base histórica. Ainda 3 commits atrás da main observada (documentação, inclusive roteiro modificado nas duas frentes; não sobrescrever os registros). HEAD anterior `ec60e76c`: CI, OTP e P0 SUCCESS. Novos [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46328999314), [OTP](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46328999346), [P0](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46328999177) em execução. | HOLD: backup lógico recuperável comprovado por restore isolado, paridade integral de objetos/ACL/RLS/funções/triggers/storage, conciliar documentação sobreposta antes do merge e autorização específica para ativação. Preflight 209/209 é METADATA_PASS_ONLY, não prova restore. Sem repair, db push, DDL ou gravação produtiva. |
| [#555 H4C/R3 Sheets](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555) | `a0399b5055a14f5d5e827edf5a27794a0922bd8a`, Draft; 14 commits à frente e 0 atrás da main observada **antes deste checkpoint documental**; somente sete arquivos de CRM/Sheets permanecem no diff. CI e friendly error pages anteriores verdes; novos [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46329001909) e [friendly error pages](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46329001868) em execução. | HOLD: autorização OAuth Apps Script de escopo mínimo, retenção/aviso/corte temporal, piloto exclusivamente sintético idempotente e revisão de privacidade. Integração desativada; nenhuma PII transferida. |
| E2.2 catálogo | [Evidência read-only](../product/EXPANSAO_CATALOGO_TECNICO_2026-11-29.md) conserva 10 categorias/25 serviços ativos e cinco famílias/26 serviços propostos sem colisão; falta cobertura explícita das propostas. | Confirmar cobertura e autorização antes de ativar grupos/serviços; não presumir disponibilidade nem repetir auditoria. |

### Pendente, ordem e instrução de retomada

1. **V4.2a P0 UX:** aviso de consentimento que sobrepõe parcialmente a triagem mobile. Próxima micro-rodada visual independente sobre main atual, desde que não exista outra PR reservando o recorte. Validar altura pequena, coexistência com CTAs e rejeição/aceitação/personalização, sem reduzir consentimento nem alterar LPs.
2. **V4.4 / QA autenticada:** obter acesso autorizado ao ambiente de homologação, testar #616 e #619 separadamente (390/768/1440, teclado/foco, permissões, filtros e persistência sintética quando autorizada). Após checks e QA, reconsultar o alias/rollback; se avançou, reconciliar mais uma vez sem promover main divergente. Nenhuma publicação de runtime nesta rodada.
3. **A1.9 e H4C:** preservar os gates acima e consultar o roteiro Admin 360; trabalhar em preparação independente sem executar alteração produtiva. A1.8 não deve ser repetida. Para #595, conciliar adendos do roteiro sem apagar evidências; para #555, manter 7 arquivos escopados e não importar alterações administrativas como parte da integração.
4. **V4.2b/V4.3/V4.5 e demais fases:** seguir as prioridades do checkpoint V4.1 e contratos existentes, sem criar outro calendário. As sete rodadas executivas permanecem abertas; A1–A12+B1–B2 continuam no roteiro administrativo (14 frentes aguardando aceite integral; A1.8 encerrada). Micro-PR, CI e documentação não equivalem a fechamento de fase.
5. **Handoff compartilhado:** antes de editar, reconsultar main, aliases, #306 e PRs/HEADs. Os estados de CI aqui são snapshot; usar o resultado atual do SHA exato, não os verdes históricos. Registrar novo delta no checkpoint correspondente, não reabrir R9/R10 da LP4 e não republicar o que já está READY. Nenhum Lovable/Max, nova dependência, credencial, dado real ou gasto adicional nesta conciliação.

**Publicação deste checkpoint:** somente documentação na main. As candidatas continuam em suas branches, sem aprovação automática de QA, merge ou ativação. A V4.1 já publicada permanece intocada.

## Gates de conciliação concluídos — 29/11/2026 (21h, Brasília)

**Feito / evidência conferida:** contexto recuperado de chats paralelos e contrastado com GitHub/Vercel; os commits e os resultados abaixo, e não os relatos históricos, determinam o estado. Main observada `142c4ebf30886e731a14404567988b4738b34121`; Production READY V4.1 `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`, quatro domínios oficiais, aliasError nulo. `lovable-editor` igual ao READY; rollback anterior #477 disponível. Main diverge (9 commits exclusivos da release e 307 exclusivos de main no instante da comparação) e não deve ser promovida integralmente.

| Frente | HEAD verificado | Resultado final dos workflows do HEAD | Estado de publicação / próximo gate |
| --- | --- | --- | --- |
| #616 UX cliente/técnico | `ca601f250ed69ea2b47b1e4baf7035beea90c7e2` | **19/19 SUCCESS**, [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46329004616); dois threads anteriores resolvidos. | 8 arquivos exclusivos, 4 à frente / 0 atrás do READY V4.1. Não mergeada; QA autenticada/visual autorizada 390/768/1440 antes de release. |
| #619 paginação Admin 360° | `33671861291aba51778e9fe82e7725d53c73ea93` | **1/1 SUCCESS**, [CI #1007](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46327458379). | 2 arquivos, candidata isolada. QA Chromium sintética anterior aprovada; falta sessão autenticada e persistência no backend autorizado. |
| #595 banco | `d064780f13e623886d5c324c844061be8fa76e32` | **3/3 SUCCESS**, [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46328999314), [P0](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46328999177), [OTP](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46328999346). | Draft/NO-GO; 25 à frente/4 atrás da main observada. Conciliar adendos sem sobrescrever; backup externo com prova de restauração e paridade integral antes de qualquer alteração remota. |
| #555 Sheets | `a0399b5055a14f5d5e827edf5a27794a0922bd8a` | **2/2 SUCCESS**, [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46329001909), [friendly error pages](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46329001868). | Draft/desativada; 14 à frente/1 atrás da main observada, somente 7 arquivos próprios. OAuth mínimo, retenção/corte, token server-only e piloto sintético idempotente. |

**25/25 workflows confirmados** nas quatro candidatas reconciliadas. O merge de V4.1 na #616 foi realizado por outra frente enquanto a comparação local desta sessão estava em curso; nenhuma atualização concorrente foi sobrescrita. O diff local previsto incorporava apenas os quatro arquivos da Home/header, compatível com a comparação remota dos oito arquivos privados preservados. Não confundir os checks verdes com a homologação autenticada nem forçar build ignorado. O executor desta sessão não dispõe de Docker/Supabase CLI ou sessão de homologação autenticada comprovada; nenhum acesso/escrita artificial na produção.

**Correção de leitura importante de E2.2:** o [checkpoint de catálogo](EXPANSAO_CATALOGO_TECNICO_2026-11-29.md) confirma 10 categorias/25 serviços ativos do catálogo geral. Os dois serviços genéricos de impressoras não pertencem aos 26 novos slugs: **0/26 novos serviços existentes, 26/26 pendentes; 0/5 famílias novas; zero vínculos explícitos elegíveis nos identificadores novos**. Esta evidência substitui a contagem anterior de 2/26. Não ativar nem anunciar disponibilidade sem declaração de cobertura e homologação pelo admin canônico.

**Em andamento / faltante:** V4.2a é o próximo recorte público (aviso de consentimento x CTA mobile, altura reduzida e escolhas integralmente preservadas); reservar branch/PR e verificar se outra frente já iniciou antes de editar. #616/#619 aguardam ambiente autenticado autorizado e release seletiva coordenada; #595/#555 mantêm os gates operacionais acima. R2–R7 continuam dependentes dos contratos (P2 indicações 3/7/1, P3 dashboard, E2 catálogo, E3 multissetorial, E4 SEO regional, P4 avaliações verificáveis). **Sete rodadas executivas continuam abertas**; V4.1 publicada e o encerramento dos checks não reduzem essa contagem. Consultar #306 e este checkpoint; preservar LP2/LP3/LP4, regras comerciais, privacidade e histórico. Publicar somente este delta documental na main; sem novo runtime, alteração de produção, dado real, Lovable/Max ou nova cobrança.

## V4.2a — aviso de privacidade sem sobreposição (29/11/2026)

- **Base e recorte:** main `acaa87a8bade100d2ff90000dc59e4b677ab9165`; Production READY #621 `7caa7bda8a4c358661924ff805a4fed772cdcf84`, editor alinhado. Consulta às PRs/branches não encontrou implementação concorrente da V4.2a; branch `fix/eut-v42a-cookie-notice-flow-20261129` reservada, sem interferir nas candidatas privadas.
- **Diagnóstico confirmado:** o `CookieNotice` fixo no rodapé encobre a ação de triagem mobile; na Home oficial, reabrir preferências mostrou painel fixo de 335 CSS px de altura no viewport desktop de 1363×936. O componente é compartilhado pelas LP2/LP3/LP4; preservar apresentação padrão fixa nestas rotas.
- **Implementado:** a opção `presentation="inline"` é utilizada exclusivamente pelo PageShell oficial, após o header e antes do conteúdo. Aviso em fluxo normal, botões de toque com no mínimo 44 px, layout compacto responsivo; sem sobreposição do CTA, sem foco/scroll forçado na primeira visita. Reabertura explícita no rodapé leva ao painel e devolve foco ao fechar. Textos, links legais, chaves, cinco categorias, aceite/rejeição/personalização, notificação e guardas de publicidade/analytics/presença preservados. A posição do aviso ocupa espaço normal da página quando aberto; não simular consentimento para esconder o aviso.
- **Validação local inicial:** 40/40 testes dirigidos em nove arquivos (aviso, shell, Ads/consentimento, presença, convite e isolamento LP2/LP4). QA Chromium com backend isolado, CI do SHA exato, conferência do diff, release seletiva e aliases permanecem em validação; não declarar publicada antes dessas evidências. Nenhuma alteração de banco, Auth, preços, catálogo, CRM, dependências/lockfile, rotas ou LPs congeladas.
- **Outras frentes:** #616/#619 aguardam QA autenticada; #595 backup/restauração e #555 OAuth/piloto; E2.2 mantém 26 propostas não ativadas. Sete rodadas principais continuam abertas. Não promover a main divergente; preservar rollback READY #621 e transportar apenas os quatro arquivos técnicos da V4.2a quando o gate for aprovado.


## V4.2a — publicação e handoff entre chats (29/11/2026, Brasília)

**FEITO / PUBLICADO.** [#624](https://github.com/hrq16000-a11y/encontreumtecnico/pull/624) integrada na main em `9fa33f866057affcd84466ed3a308acf17373130`, 8/8 workflows SUCCESS ([CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46331261087)). [#625](https://github.com/hrq16000-a11y/encontreumtecnico/pull/625) release seletiva sobre READY #621, 8/8 workflows SUCCESS ([CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46331509549)); HEAD candidato `6e86d5ca076cc7bcf0ad8af48c19f4f1d7f3d403`; merge publicado `689aaf980e4dfb636696f0859707bf333e62300d` na branch `release/eut-prod-baseline-lp2-20261129`. Comparações e leitura dos blobs confirmaram exatamente os mesmos quatro arquivos técnicos no candidato e no merge; a documentação permaneceu em main. Sem promover main divergente.

- **Produção READY:** [deployment dpl_63jvi88zWn5hgCFq4oCH5Soze4fe](https://vercel.com/msolus/encontreumtecnico/63jvi88zWn5hgCFq4oCH5Soze4fe), SHA exato acima, aliasError nulo; www.encontreumtecnico.com.br, encontreumtecnico.com.br, www.encontreumtecnico.com, encontreumtecnico.com. Rollback #621 `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L` continua READY e rollbackCandidate=true. `lovable-editor` alinhado por fast-forward sem força, comparação final idêntica ao SHA publicado; não significa validação de renderização dentro do editor. Nenhuma execução Lovable/Max.
- **QA:** TypeScript PASS e 40/40 testes dirigidos em nove arquivos tanto na main candidata quanto na release isolada; Chromium real local em 320×568, 390×500, 390×844, 768×1024 e 1440×900. Aviso inicial/personalização em fluxo normal, CTA alcançável sem escolher consentimento, sem interseção do aviso com main/CTA, altura mínima de 44 px, aceite/rejeição/personalização e reabertura por teclado com retorno de foco, persistência pela mesma chave e categorias, zero erros de página/overflow horizontal nos cenários exercitados. /servicos inline; LP2/LP3/LP4 preservaram comportamento fixo original. Backend de teste isolado, chamadas externas bloqueadas. Em produção, Home revalidada pelo navegador 1363×936: preferências reabertas, posição static, painel 335 px (mesma altura anterior, agora no fluxo), final do painel coincide com início do main, foco no aviso e três botões de 44 px. Nenhuma preferência alterada no navegador produtivo e nenhuma triagem enviada. Limites: aviso ocupa espaço na página enquanto aberto e pode deslocar CTA abaixo da dobra; não medidos CLS/Core Web Vitals de produção; não é QA autenticada.
- **Preservado:** nenhuma alteração em banco, Auth, dados, cadastro, preços, regras comerciais, CRM, dependências, LP2/LP3/LP4, campanhas ou ativação de catálogo; guardas de publicidade/presença e consentimento intactos. Não repetir V4.1/V4.2a nem republicar LPs congeladas.

### EM ANDAMENTO / FALTA PARA CONSOLIDAR

| Frente | Snapshot observado após publicação | Próxima ação/gate |
| --- | --- | --- |
| [#616 UX privada](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616) | Aberta, HEAD `ca601f250ed69ea2b47b1e4baf7035beea90c7e2`; 19/19 SUCCESS históricos do HEAD, 8 arquivos exclusivos, 4 à frente/1 atrás do novo READY. | Reconciliar somente V4.2a no ramo da candidata, revalidar diff e checks do novo SHA; QA autenticada autorizada cliente/técnico (390/768/1440, foco, permissões, filtros e persistência em homologação). Não promover sem gate. |
| [#619 Admin 360°](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619) | Aberta, HEAD `33671861291aba51778e9fe82e7725d53c73ea93`; 1/1 SUCCESS histórico do HEAD, 2 arquivos exclusivos, 2 à frente/1 atrás do novo READY. | Reconciliar V4.2a separadamente, checks e QA autenticada/persistência no backend autorizado; sem merge/promoção cega. |
| [#595 banco](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595) | Draft, HEAD `d064780f13e623886d5c324c844061be8fa76e32`, 3/3 SUCCESS históricos; 25 à frente/6 atrás da main antes deste checkpoint. | HOLD: backup externo com restauração comprovada, paridade integral de objetos/ACL/RLS/funções/triggers/storage e conciliação dos adendos. Preflight 209/209 METADATA_PASS_ONLY; nenhuma DDL/repair/db push. |
| [#555 Sheets](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555) | Draft, HEAD `a0399b5055a14f5d5e827edf5a27794a0922bd8a`, 2/2 SUCCESS históricos; 14 à frente/3 atrás da main antes deste checkpoint; sete arquivos exclusivos. | HOLD: OAuth mínimo Apps Script, retenção/aviso/corte, token server-only e piloto sintético idempotente; desativada, sem PII transferida. |
| E2.2 catálogo | 10 categorias/25 serviços ativos gerais; 0/26 novos slugs, 0/5 famílias, nenhum vínculo explícito elegível nas propostas. | 26 propostas pendentes de cobertura e autorização; não ativar nem prometer disponibilidade. |
| V4.2b/V4.3/V4.4/V4.5 | V4.2a entregue; outras frentes não encerradas. | Próximo recorte público independente: V4.2b diretório/perfis; V4.3 editorial; V4.4 QA autenticada e frentes privadas acima; V4.5 acabamento. Consultar roadmap e #306 antes de reservar uma micro-PR. |

**Instrução comum aos demais chats:** este é o checkpoint único de retomada; reler main/READY/aliases/rollback e PRs abertos antes de editar. Os HEADs e checks registrados são snapshots, não aprovação futura. As candidatas privadas estão um commit de release atrás, seus diffs próprios são disjuntos dos quatro arquivos V4.2a, porém não foram alteradas nesta micro-rodada para preservar os ramos coordenados por outras frentes. Atualizar um ramo por vez com lease/checagem do HEAD, conferir diff e nova CI antes de homologar. Se outra frente avançou, registrar apenas o delta; não duplicar publicação, reabrir R9/R10 da LP4, ou promover main integral. As **sete rodadas executivas continuam abertas**, bem como as frentes do roteiro administrativo aguardando aceite; não confundir micro-release com encerramento de fase. Em ambiente autorizado, fazer QA autenticada sem usar dados artificiais na produção. Nenhuma tarefa de outros chats foi marcada concluída sem prova.

**Publicação deste registro:** documentação na main, separada do runtime READY; nenhuma segunda publicação de aplicação necessária.


## Conciliação V4.2b/V4.3 — paridade runtime e gates remanescentes (30/11/2026)

### Referências verificadas
- **Main:** `c8344859edf6e27661f63677d3e5d66a42970cbb` (inclui #628, skill documental de motion).
- **Production READY:** `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; aliases .com/.com.br e www confirmados, `aliasError: null`.
- **Rollback:** `7caa7bda8a4c358661924ff805a4fed772cdcf84`, deployment `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`, READY.
- **Divergência:** main 311 commits à frente e 10 atrás da Production READY, com ancestral comum `56848e3632cb308b5095b95bea1ef40e31b6b614`. Não promover main integralmente.

### V4.2b — diretório e perfis públicos
Comparação de blobs entre main e Production READY confirmou identidade nos arquivos de runtime centrais:
- `src/routes/tecnicos.index.tsx` — `855621b71278aa05b3d8631b24b6eb110b358cf2`
- `src/components/technician-search-card.tsx` — `44c08f4ce4e1e9ffdffce043eb3e932ac49228f6`
- `src/components/public-technician-profile.tsx` — `f222d2ea108170aefad07979785b391ee1bc0989`
- `src/routes/tecnicos.$tecnicoId.tsx` — `824f6a649053382ba84a4e4170e691a45b5c3e6e`
- `src/lib/technicians.functions.ts` — `ce66aace4f2a8b735fce1b115fa9ce0e51c6a1b7`
- `src/lib/technician-local-ranking.ts` — `483136ed975febcf22aab200f27a0a81ee4c0a69`
- `src/lib/public-directory-pagination.ts` — `af42f9c80dd864de008a0e3f6706fb938d4e2323`

A branch `round/eut-profile-navigation-v2-20261129` foi encontrada com um commit exclusivo e 311 commits de atraso em relação à main. Seus blobs de componente e teste do perfil coincidem com os da main; o checkpoint nela é uma versão documental anterior. Não há delta de runtime exclusivo que justifique merge, cherry-pick ou novo deployment. Preservar a branch, sem force-push ou exclusão.

**Resultado V4.2b:** o código central de diretório, cartão, perfil, ranking e paginação já está no Production READY. Não abrir PR concorrente nem republicar os mesmos arquivos. A homologação visual real em 390/768/1440 e a sessão autenticada continuam gates distintos; esta conciliação de blobs não equivale a QA visual.

### V4.3 — serviços, cobertura, guias e páginas regionais
Também coincidem entre main e Production READY os blobs:
- `src/routes/servicos.$categoria.tsx` — `8c0a728c67af85406ef1f6c33c861edd33dfe843`
- `src/routes/guias.index.tsx` — `450c1b9c9f39b6d89647e39df8a132e8592c79c4`
- `src/routes/guias.$slug.tsx` — `e737ae0401c50f063c000bedd0e7d7da975b1199`
- `src/routes/cobertura.tsx` — `42abb48d30a616b3069160a3fe61126d587548a7`
- `src/routes/cidades.$uf.$cidade.tsx` — `e3834441ba4dda5cf406a9b07ef3216b78f84bbf`
- `src/components/public-seo-discovery.tsx` — `d94a024f2217a4a115d6d08b9ec7125e25b50727`
- `src/components/service-request-editorial.tsx` — `f7167932dc82dd7332dcc3a256a7d764d967928c`
- `src/lib/public-sitemap-index.ts` — `fc436bb3e09ffb0cf21cfa7008006ef0e9a5fd61`
- `src/routes/sitemap[.]xml.ts` — `d5af023f5d55647942ec00aec20696c7c71303c3`

**Resultado V4.3:** os arquivos centrais dessas superfícies já estão publicados na Production READY. Não há release seletiva a fazer só para republicar conteúdo idêntico. Permanecem válidos os gates de conteúdo factual, catálogo ativo, sitemap/canonical/JSON-LD e indexabilidade; paridade de código não prova indexação por buscadores nem cobertura de profissionais.

### Frentes paralelas e gates
- **#616 — UX privada cliente/técnico:** HEAD `ca601f250ed69ea2b47b1e4baf7035beea90c7e2`, 8 arquivos exclusivos, 19/19 workflows SUCCESS. Base de release avançou um commit com V4.2a; comparação com o novo READY mostra somente os 8 arquivos próprios. Mergeability confirmada, mas **não integrada nem publicada**. Falta homologação autenticada/autorizada 390/768/1440, persistência e permissões; não substituir por smoke anônimo.
- **#619 — paginação Admin 360°:** HEAD `33671861291aba51778e9fe82e7725d53c73ea93`, 2 arquivos exclusivos, CI 1/1 SUCCESS. Base de release contém V4.2a; diff permanece restrito aos dois arquivos próprios e a PR está mergeable. **Não integrada nem publicada**; falta sessão administrativa autenticada e QA funcional/persistência autorizada.
- **#627 — dossiê de triagem e handoff:** HEAD observado `10786a85c312a2f63f0a6b25981737fe49936b0f`, 13 arquivos, pronto para revisão. No momento da consulta, 8 de 9 workflows haviam concluído com sucesso e o CI geral permanecia em execução; não integrar nem publicar antes do último gate e da QA 390/768/1440. Esta frente pertence ao chat paralelo; preservar sua autoria e não duplicar alterações em `problem-assistant`, `assistance-funnel`, `assistance-draft` ou `technical-expansion`.
- **#628 — skill Cinematic Motion & Scroll Experience:** integrada à main no SHA `c8344859edf6e27661f63677d3e5d66a42970cbb`, CI SUCCESS; somente documentação, sem biblioteca instalada ou runtime alterado.
- **#595 banco:** permanece Draft; HEAD `d064780f13e623886d5c324c844061be8fa76e32`. Manter NO-GO para DDL, repair, db push ou escrita produtiva até backup lógico com restauração comprovada, paridade e autorização.
- **#555 Sheets:** permanece Draft/desativada; HEAD `a0399b5055a14f5d5e827edf5a27794a0922bd8a`. Sem transferência de PII; aguardar OAuth de escopo mínimo, retenção e piloto sintético idempotente.

### Próxima sequência, sem criar fila concorrente
1. Aguardar o CI final e a homologação do #627 na frente responsável; não tocar nos arquivos reservados.
2. Obter ambiente/sessão autenticada autorizada para concluir #616 e #619, preservando os seus diffs e o novo baseline V4.2a.
3. Manter as proteções de #595 e #555; não executar migração ou sincronização real.
4. Não reabrir V4.2b/V4.3 para duplicar código já publicado. Avançar para a próxima lacuna pública apenas após QA visual real demonstrar um defeito ou melhoria mensurável.
5. As sete rodadas executivas principais continuam abertas; nenhuma foi encerrada por esta paridade de blobs, pela documentação #628 ou pela release V4.2a.

**Natureza deste adendo:** documentação de conciliação. Nenhum runtime, dado, banco, RLS, preço, LP2/LP3/LP4, deployment, alias ou configuração Lovable foi alterado.


## Continuidade exclusivamente pelo Git — 29/11/2026 BRT (30/11 UTC)

Micro-rodada de conciliação, sem iniciar novas frentes. GitHub e Actions remotos são o caminho de execução; sem sessão Work, terminal local, Lovable/Max ou reexecução das etapas já comprovadas. Referências e gates anteriores continuam valendo; este adendo atualiza os estados observados.

### FEITO nesta rodada

- Production READY V4.2a permanece `689aaf980e4dfb636696f0859707bf333e62300d` / [deployment](https://vercel.com/msolus/encontreumtecnico/63jvi88zWn5hgCFq4oCH5Soze4fe), branch oficial de release e `lovable-editor` no mesmo SHA. Rollback V4.1 READY `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`. Não criar deploy repetido.
- **#616:** merge normal do READY na branch existente, com lease do HEAD antigo `ca601f250ed69ea2b47b1e4baf7035beea90c7e2`; novo HEAD `4858758f19034b97b8f684051ff80cfd87731764`. Compare com READY: 5 à frente, 0 atrás, exatamente 8 arquivos exclusivos. Os 8 blobs próprios são idênticos ao HEAD anterior, e os 4 blobs V4.2a recebidos são idênticos ao READY. PR permanece aberta.
- **#619:** merge normal do READY na branch existente, com lease do HEAD antigo `33671861291aba51778e9fe82e7725d53c73ea93`; novo HEAD `a94adc5a78f781b905dfe1dd308558d84a0389fb`. Compare com READY: 3 à frente, 0 atrás, exatamente 2 arquivos exclusivos. Os 2 blobs próprios são idênticos ao HEAD anterior, e os 4 blobs V4.2a recebidos são idênticos ao READY. PR permanece aberta.
- Ambas as atualizações foram fast-forward, sem force-push, descartes de commits, modificações nos patches próprios ou mudança de escopo. As descrições dos PRs existentes também foram atualizadas. Os workflows do novo HEAD foram disparados automaticamente.
- **#627:** o outro chat integrou a triagem à main no commit `7e1e81fdce40a9aeef54eadc7756dafc3072f7f7`; HEAD `5982c0c6b2d166682b2f8680e0d4b1dd43f35e82` com 9/9 workflows SUCCESS. O checkpoint específico [AI_TRIAGE_DOSSIER](../qa/AI_TRIAGE_DOSSIER_2026-11-30.md) foi atualizado pelo responsável. Não reimplementar o composer/funil.
- **#630:** a frente responsável abriu a release seletiva da triagem sobre READY V4.2a. Draft, HEAD `7370d9fd81f90d0265c1046f7395125a98603f7f`, 13 arquivos, mergeável, 8/9 checks SUCCESS e CI em execução no momento da consulta. Não alterar seus arquivos nem abrir segunda release concorrente. Não publicada.

### EM ANDAMENTO / FALTA

| Frente | Estado e continuidade |
| --- | --- |
| [#616](https://github.com/hrq16000-a11y/encontreumtecnico/pull/616) | Reconciliada; 19 workflows do novo HEAD iniciados, [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46334871150). Aguardar checks exatos e QA autenticada autorizada cliente/técnico, com permissões, contexto, foco e persistência. |
| [#619](https://github.com/hrq16000-a11y/encontreumtecnico/pull/619) | Reconciliada; [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46334896832) iniciada. Aguardar checks e QA autenticada autorizada Admin 360°, cursor, busca/filtros e persistência. |
| [#630](https://github.com/hrq16000-a11y/encontreumtecnico/pull/630) | Release seletiva em curso no chat responsável; [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46334860365). QA 390/768/1440, teclado, foco, autorização administrativa e gate H4C conforme descrição vigente; sem lead real em QA. |
| [#595](https://github.com/hrq16000-a11y/encontreumtecnico/pull/595) | Draft; HEAD `d064780f13e623886d5c324c844061be8fa76e32`, 25 à frente/11 atrás da main `ce98d0d077ebf71810c6eef846c726012dd02c8e`. Manter a mesma frente; backup restaurável e paridade integral antes de migração. |
| [#555](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555) | Draft/desativada; HEAD `a0399b5055a14f5d5e827edf5a27794a0922bd8a`, 14 à frente/8 atrás da mesma main. Reconciliar pela frente responsável, incluindo teste sintético de projeção do dossiê e verificação do limite de descrição; gates OAuth/retensão/lease/piloto continuam. Nenhuma sincronização efetiva. |
| V4.2b / V4.3 | Paridade dos arquivos centrais já demonstrada; não republicar. QA visual e verificação factual/SEO são gates distintos. |
| E2.2 / LP2–4 | Sem nova ativação: 26 propostas de serviços pendentes; LPs congeladas. Sete rodadas executivas continuam abertas. |

### Coordenação entre chats

1. Retomar sempre os mesmos PRs; não reconstruir, rebasear com força, promover a main divergente nem duplicar a frente de outro chat.
2. Antes de publicar uma candidata privada ou de triagem, conferir SHA, CI, QA autorizada, READY e rollback atuais. Se uma candidata publicar primeiro, reconciliar as restantes com o novo READY e repetir apenas gates afetados.
3. Não transformar checks de GitHub, QA sintética ou leitura de sessão em prova de persistência autenticada real. Não criar lead fictício em produção.
4. Somente documentação deste checkpoint será integrada à main nesta rodada. Não houve escrita em banco, alteração de configuração ou nova publicação de runtime; o deployment oficial está preservado.



## Continuidade H4C/R3 sobre o dossiê #627 — Git (29/11/2026 BRT)

### FEITO
- Reutilizada a única candidata existente [#555](https://github.com/hrq16000-a11y/encontreumtecnico/pull/555), sem reiniciar a integração ou criar outra planilha. A main `4a4c4223e6c75f9120b8ef3b2890baf63bbaaa09`, que inclui #627 e #631, foi incorporada em merge normal `d0e92f452a7ce7c47b898b2410d43a68ae086fd9`; os 7 blobs próprios anteriores foram preservados, sem colisão com os 20 arquivos da main. Atualização fast-forward com lease, sem força.
- HEAD `0a3099f1b1ca2615e451f590a00b15c4a09b914a`: 16 à frente/0 atrás da main verificada, os mesmos 7 arquivos exclusivos; patch de 3 arquivos (projetor R3, testes e README). O antigo truncamento de 1.400 caracteres da coluna Descrição podia eliminar campos do novo dossiê. Agora preserva o trecho Problema + dossiê completo dentro do limite canônico da mensagem inteira (3.000 pontos de código), rejeitando registros acima do limite em vez de exportar informação parcial. Redação heurística de dados de acesso, cartão e endereço somada a telefone/e-mail/CPF; não é anonimização garantida.
- Regressões novas usam `buildAssistanceLead` e `buildLocalTriageDossier` reais com dados sintéticos: preservação de resumo/equipamento/sintomas/urgência/modalidade/próximo passo após 1.400 caracteres; recusa de mensagem maior que 3.000; colunas e status originais; sem afirmar entrega. Apps Script preservado com 24 colunas, escrita RAW, lock e idempotência. Nenhuma mudança de credenciais, escopo OAuth, gatilho, banco, dependências, Vercel, Lovable ou dados reais.
- #555 continua Draft, mergeável e desativada. [CI do SHA exato](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46336158501) iniciado, workflow de páginas de erro [SUCCESS](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46336158544); consultar checks e descrição do PR para conclusão posterior ao snapshot.

### EM ANDAMENTO E FALTA
- #555: autenticação Google de escopo mínimo, finalidade/retensão e aviso aprovados, lease de escritor único, segredos server-only, corte temporal e exclusão coordenada; piloto sintético isolado e primeira sincronização autorizada/verificada antes de ativar. Não criar novo destino nem afirmar sincronização.
- #630: release da triagem continua aberta, não Draft, HEAD `7370d9fd81f90d0265c1046f7395125a98603f7f`, 9/9 checks SUCCESS históricos do SHA exato. Depende dos gates H4C e homologação visual/autenticada conforme PR. Não transportar #555 para produção antes deles.
- #616 (19/19) e #619 (CI SUCCESS) continuam reconciliadas com READY V4.2a; falta QA autenticada autorizada e persistência. #595 continua Draft, backup restaurável/paridade integral obrigatórios; E2.2 ainda sem ativação, LPs congeladas. As sete rodadas executivas permanecem abertas.
- READY oficial preservado `689aaf980e4dfb636696f0859707bf333e62300d`, `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, rollback `7caa7bda8a4c358661924ff805a4fed772cdcf84`. Nenhum deployment novo; PR documental independente do runtime. Caminho de continuidade exclusivamente Git/Actions, sem sessão Work ou Lovable.


## V4.5-M1 — Portal vivo: Emil + Reanimate (29/11/2026 BRT)

### Feito nesta micro-rodada (Git)
- Base main verificada `20f448095e6732097a6102997b756862967f420f` (inclui checkpoint administrativo #633 e atualização paralela de 2 linhas no teste de perfil público, sem colisão), Production READY `689aaf980e4dfb636696f0859707bf333e62300d`. Blobs de Home, CSS e teste editorial idênticos à base de produção antes do recorte; #630 mantém escopo separado em triagem/funil/teste home-official, sem colisão com os três arquivos M1. #439 histórica Draft, divergente (36 commits à frente/141 atrás do READY observado): não ressuscitar/reconstruir a Home. #616/#619, #555/#595 permanecem nos PRs existentes.
- **Emil** já integrado como diretriz (AGENTS/EMIL_DESIGN_ENGINEERING, fontes upstream reconsultadas); **Reanimate** não identificado nos registros/manifestos pesquisados, incorporado como metodologia de especificação e comparação visual autoral em [Cinematic Motion & Scroll](../skills/CINEMATIC_MOTION_SCROLL_EXPERIENCE.md). Não instalação de CLI ou dependência; licença MIT da ferramenta não autoriza copiar referências/ativos. AGENTS e changelog atualizados. O portal vivo deve ser dinâmico de forma útil e acessível em todas as jornadas, nunca motion compulsório.
- M1 em `src/routes/index.tsx`, `src/styles.css`, `src/lib/home-editorial-motion.test.ts`: feedback de pressão nos dois CTAs, seta dos cartões de especialidades/modalidades, hover fine-pointer para imagem/seta e três marcadores progressivos de seção (CSS `view()` com fallback estático). 150ms com curva nativa já existente; geometria dos controles imóvel e sem transform em teclado/reduced-motion. Conteúdo/CTA/hero/SSR não escondidos nem atrasados. Preservados busca, localidade, catálogo, dossiê, cadastro, consentimento, links, anúncios e LP2/3/4. Sem dependência nova, script de terceiro, banco, CRM, Work, Lovable ou mudança de preço.
- A regressão estática focada reaproveita o teste editorial existente; CI remoto normal do SHA candidato (não repetir baterias de outras frentes). Não alegar QA visual, captura frame a frame ou Web Vitals sem evidência.

### Em andamento e pendente
- Micro-rodada M1: somente integração à main após CI do HEAD escopado e rechecagem de base. Antes de publicar runtime, homologação visual 390/768/1440, toque, teclado, reduced-motion, scroll sem bloqueio, ausência de overflow e sem regressão material de performance; release seletiva sobre READY então vigente, rollback saudável, coordenada com #630/#616/#619 (não promover main inteira).
- Sequência: M2 diretório/cartões e perfis, apenas após identificar delta real (paridade V4.2b já demonstrada); M3 páginas editoriais/descoberta e navegação, após V4.3 e validação factual; M4 estados de funis, áreas autenticadas/admin após publicação/homologação própria, sem animar operações frequentes. Usar referências como método, não redesenhar tudo; cada rodada atualiza este registro, preserva as LPs congeladas e não reabre frentes encerradas.
- #555 2/2 checks SUCCESS, 10/10 testes R3, 1.358/1.358 em 239 arquivos, build aprovado no HEAD `0a3099f1`; permanece Draft e desativada. #630 9/9 históricos, sem promoção antes de QA e H4C. #616/#619 checks verdes, QA/persistência autenticada pendente. #595 backup/restauração e paridade, E2.2 ativação pendente. Sete rodadas executivas continuam abertas; M1 é recorte de V4.5, não rodada executiva extra.
