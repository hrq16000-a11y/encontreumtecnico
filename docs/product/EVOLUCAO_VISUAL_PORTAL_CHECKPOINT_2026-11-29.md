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
