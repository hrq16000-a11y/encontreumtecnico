# Contrato de descoberta e triagem inteligente — Pilar 1

**Data:** 28/11/2026. **Escopo:** Rodada 1 documental e Rodada 2 de seleção contextual, autorizada posteriormente pelo proprietário.
**Estado:** contrato e seleção contextual verificados no ambiente local; não constitui homologação completa do portal, confirmação do banco em produção, merge, sincronização GitHub ou publicação.

## 1. Autoridade, preservação e leitura obrigatória

A especificação integral do proprietário está preservada no Anexo A, sem reescrever seu conteúdo. Este documento complementa `../AGENTS.md` e `CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md`, sem substituir regras comerciais, privacidade ou autorizações existentes. Consulte também `CONTRATO_SEO_CONHECIMENTO_IA.md`, `checkout-contact-activation.md` e as propostas e evidências em `docs/sql/`, `docs/migration/` e `docs/qa/` antes de qualquer execução futura pertinente.

- Repositório oficial declarado: `hrq16000-a11y/encontreumtecnico`.
- Domínio oficial declarado e utilizado nos canonical atuais: `https://www.encontreumtecnico.com.br`.
- Manter TanStack Start, React, Supabase dedicado, catálogo, solicitações e administração existentes.
- Nenhuma autorização para novo banco, SQL, importação, autenticação, pagamentos, DNS, integração externa, alteração de LP2 ou deploy decorre desta rodada.
- Não modificar regras tarifárias por inferência: não cobrar do profissional, não fazer leilão; distinguir serviço prestado, contato/indicação e eventual oferta própria homologada.
- O contrato de CRM possui condições específicas de evidência, persistência e eventual oferta remota. Não aplicá-las indiscriminadamente à busca, suporte de cadastro ou indicação; preservar o perfil local e a matriz comercial vigente.

## 2. Missão e medida de resultado

Ajudar o cliente a encontrar o profissional adequado ao problema, à especialidade, à localização, à modalidade e à cobertura realmente informada. Preservar valorização, confiança, proximidade, transparência, negociação livre e contato permitido conforme contratos. A medida de negócio é a quantidade mensal de clientes cujas solicitações foram aceitas por técnicos; abrir um popup, uma conversa ou um formulário não equivale a solicitação aceita.

## 3. Arquitetura consolidada — reutilização, não reconstrução

```text
Home / busca / perfil / cidade / especialidade / guia / contato
  |-- busca direta, sem exigir triagem
  |     -> filtros canônicos -> listApprovedTechnicians
  |     -> elegibilidade pública + cobertura -> ranking -> paginação
  |     -> TechnicianSearchCard -> perfil público
  |
  |-- ProblemAssistant -> triageProblem
  |     -> classificador local; refinamento opcional AI Gateway
  |     -> sugestão -> filtros + rascunho -> busca
  |
  |-- openFreeHelp(context) -> evento eut-open-free-help
        -> FreeSearchHelp -> AssistanceFunnel
        -> revisão + consentimento -> contact_messages
        -> confirmação do registro -> WhatsApp opcional da equipe

Fluxo autenticado de cliente/técnico -> service_requests / histórico
Admin existente -> filas + SearchMetrics -> admin_search_metrics
Buscas consentidas -> recordSearch -> search_events
```

**Distinção fundamental:** a entrada guiada pública registra `contact_messages`; ela não demonstra criação automática em `service_requests`. Os dois contratos já existem e devem ser reconciliados sem criar um terceiro funil ou um segundo painel. Os modos `direct` e `managed` são modelos de encaminhamento, não modalidades técnicas presencial/remoto/bancada.

## 4. Inventário verificável

Legenda: **existente no código** não significa implantado no Supabase dedicado; **parcial** exige aperfeiçoamento; **não verificado** exige evidência externa/autenticada; **planejado** não é implementação.

| Camada | Caminhos e contratos reais | Estado e limites observados |
|---|---|---|
| Busca pública | `src/routes/tecnicos.index.tsx`; `src/lib/technicians.functions.ts` | Existente: loader, filtros de categoria, serviço, UF, cidade, bairro, região, prioridade e página. Não recebe descrição livre do problema como parâmetro de busca. |
| Catálogo ativo | `src/hooks/use-active-categories.ts`; `src/hooks/use-active-services.ts`; `eut_service_categories`, `eut_service_types` | Existente: seleção apenas de entradas ativas; validação server-side da categoria/serviço e da relação entre eles. Hooks carregam catálogo no cliente; não declarar ausência de waterfall ou paridade SSR sem medir. |
| Taxonomia editorial e triagem | `src/lib/service-catalog.ts`; `src/lib/service-taxonomy.ts`; `src/lib/problem-triage-local.ts`; `src/lib/categories.ts` | Há mapeamentos locais/editoriais e aliases. Reconciliar com catálogo ativo, sem inventar novo catálogo ou inferir competências a partir de rótulo legado genérico. |
| Triagem | `src/components/problem-assistant.tsx`; `src/lib/problem-triage.functions.ts`; `src/lib/problem-triage-local.ts`; `src/lib/triage-draft.ts` | Existente: entrada explícita, limite de 10–1000 caracteres, classificação local, IA opcional e fallback em erro/ausência de chave. **Não há rate limiter, cache ou orçamento próprio explícito nesse handler.** |
| Município e bairro | `src/components/municipality-picker.tsx`; `src/lib/neighborhood-sources.ts`; `src/lib/location-labels.ts`; `eut_ibge_municipalities` | Componentes/fontes existem; cadastro canônico e bairro precisam ser utilizados conforme contexto, sem afirmar que todo campo da busca usa IBGE. Cidade na busca é filtro textual com consulta auxiliar ao catálogo. |
| Localização sugerida | `src/components/customer-location-button.tsx`; `src/lib/customer-location.ts`; `src/lib/regional-suggestion.ts`; `src/lib/regional-hint.functions.ts` | Código contempla dispositivo e referência regional aproximada. Handler da busca lê headers regionais da Vercel e verifica cidade no IBGE antes de ranking automático. IP não é precisão geográfica e disponibilidade desses headers depende da hospedagem. |
| Cobertura e ranking | `src/lib/technicians.functions.ts`; `src/lib/technician-local-ranking.ts`; `src/lib/public-directory-pagination.ts` | Existente: cidade-base, cidades atendidas por IDs, UF e estado inteiro declarado; cobertura combinada e deduplicada antes da paginação em busca municipal/ranking global. Ranking por bairro/cidade/UF e desempates existentes. Não calcula distância GPS ou raio real. |
| Elegibilidade | `src/lib/public-eligibility.ts`; `src/lib/public-profile-text.ts` | Existente: consulta de aprovados + RPC `eut_public_eligible_technician_ids`; falha de moderação bloqueia resultado, não concede acesso. Comentário aponta proposta SQL de ativação: implantação não confirmada nesta rodada. |
| Publicação administrativa | `listAdminPublished` em `src/lib/technicians.functions.ts`; RPC `eut_public_admin_technicians` | Código prevê fonte administrativa autorizada com campos públicos. Não exigir conta fictícia nem afirmar que todo cadastro depende de conta vinculada; aplicação real da RPC precisa de evidência autorizada. |
| Cartões e perfis | `src/components/technician-search-card.tsx`; `src/components/public-technician-profile.tsx`; `src/routes/tecnicos.$tecnicoId.tsx`; `src/routes/tecnico.$slug.tsx` | Arquivos existentes. `PublicTechnician` possui campos de cobertura, foto e sinais opcionais; operações públicas são carregadas no perfil via RPC e schema estrito. Não afirmar que todas as modalidades já aparecem nos cartões/lista. |
| Operação declarada | `src/lib/technician-operations-contract.ts`; `src/components/technician-operations-editor.tsx`; RPC `eut_public_technician_operations` | Existente: ferramentas, transporte, deslocamento, janelas, estimativas e regras declaradas de deslocamento. Não é enum das cinco modalidades técnicas; RPC opcional com falha segura. |
| Seleção pesquisável | `src/components/ui/searchable-choice.tsx`; `src/lib/searchable-options.ts`; `src/components/municipality-picker.tsx`; `src/components/debounced-text-filter.tsx` | Reutilizáveis presentes; a busca ainda contém selects nativos e filtros textuais. Universalização é parcial, não nova biblioteca. |
| Popup contextual | `src/components/free-search-help.tsx`; `src/lib/free-search-help.ts`; `src/components/assistance-funnel.tsx` | Existente: evento global, carregamento lazy, modal desktop/base mobile, Escape, foco contido e retorno de foco, scroll-lock. Arrasto não é exigência do proprietário e não deve ser acrescentado como requisito. |
| Contexto e rascunho | `FreeHelpContext`; `src/lib/assistance-draft.ts`; `src/lib/unsent-ui-draft.ts`; `src/lib/triage-draft.ts` | Existente: serviço, técnico, problema inicial, cidade/UF/bairro, modo e guia. Não possui contrato completo de origem imutável, posicionamento, UTM sanitizada ou modalidade técnica. Rascunho local não é persistência no CRM. |
| Registro público e contato | `AssistanceFunnel.finish`; `src/lib/assistance-intent.ts`; `src/lib/assistance-whatsapp.ts`; `contact_messages` | Existente: nome/email/consentimento antes da inserção; sucesso após resposta, WhatsApp da equipe somente na tela de registro confirmado. Não há idempotency key nem identificação durável de solicitação retornada nessa inserção. Não enviar mensagens reais nesta auditoria. |
| Solicitação autenticada | `src/routes/area-cliente.tsx`; `src/routes/area-tecnico.tsx`; `src/components/request-list.tsx`; `src/components/technician-direct-requests.tsx`; `service_requests` | Fluxo e arquivos existentes, com testes relacionados; aceitação por conta real e consulta administrativa não exercitadas nesta rodada documental. |
| Sem resultados | `src/routes/tecnicos.index.tsx`; `groupTechniciansByDeclaredArea`; `openFreeHelp` | Já há ajuda contextual, registro de necessidade, recrutamento, retorno à primeira página e grupos de outras localidades em modo prioridade regional. Não caracterizar como página sem saída. Alternativas de modalidade/cidades relacionadas ainda precisam integração. |
| Analytics | `src/lib/search-analytics.ts`; `src/test/search-analytics.test.ts`; `search_events` | Consentimento, schema e gravação existentes. Payload atual só contabiliza especialidade/cidade/região e quantidade da página carregada; não soma todas as páginas nem inclui todos os filtros avançados. |
| Administração | `src/routes/admin.tsx`; `src/routes/admin_.$secao.tsx`; `src/components/search-metrics.tsx`; `src/components/admin-request-queue.tsx`; RPC `admin_search_metrics` | Painel/filas/gráficos existentes. RPC e permissões no banco ativo não verificadas ao vivo. Não criar segundo painel; gráficos de modalidades, conversão/abandono e demanda sem cobertura são escopo futuro. |
| SEO e descoberta | `src/routes/index.tsx`; `src/routes/cidades.$uf.$cidade.tsx`; `src/routes/servicos.$categoria.tsx`; `src/routes/guias.$slug.tsx`; `src/routes/sitemap[.]xml.ts`; `src/lib/public-sitemap-index.ts` | Rotas, títulos/OG/canonical e sitemap index existem. Não trocar por sitemap simplificado nem criar páginas thin para cada combinação. |

## 5. Contrato de busca e taxonomia

- Identificadores canônicos vêm do catálogo ativo; labels, aliases e sinônimos servem para localizar e confirmar uma opção, não conceder competência ao técnico.
- Busca direta deve continuar disponível. Problema/equipamento/sintoma podem gerar proposta de especialidade; confirmar/corrigir sem forçar assistente.
- Campos extensos: digitação, sugestões limitadas, acentos/caixa/sinônimos, teclado e toque; manter IDs, labels legíveis, vazio/erro/loading e opção manual onde permitida.
- Mudança de UF/cidade invalida contexto incompatível, preserva edições explícitas e reseta paginação apropriadamente. Município homônimo exige UF ou escolha confirmável.
- Filtros técnicos previstos: problema, equipamento, categoria/subcategoria/serviço, UF/município/bairro quando disponível, CEP quando pertinente, raio declarado, cobertura, modalidade e urgência. Só introduzir filtros sustentados por atributos reais e validação existente no servidor.
- Aplicar compatibilidade e elegibilidade antes de ordenação; ordenação global antes de paginação. Preservar prioridades existentes, não substituir por menor preço. Não converter número de itens da página em total nacional de resultados.

## 6. Modelo de cobertura e localização

Separar cidade-base, município atendido, proximidade realmente calculada e remoto declarado. `service_radius_km` é declaração do profissional, não prova de distância. IDs IBGE de cobertura e `covers_entire_state` devem preservar a semântica existente. Não inventar bairro por geocoder ou herdar bairro da cidade-base para outra cidade.

Precedência: escolha explícita > contexto inequívoco da página > sugestão aproximada revisável > ausência de localização. GPS exige autorização; IP/DDD/operadora não determinam endereço exato. Não pedir endereço residencial na descoberta. Não persistir coordenadas em analytics, logs ou solicitação por conveniência. Fonte oficial de município deve poder falhar sem bloquear pesquisa manual.

## 7. Contrato de triagem e modalidades

Triagem é orientação inicial, não diagnóstico. Reutilizar o fallback determinístico existente e reconciliar seu vocabulário com serviços ativos. Ambiguidade deve gerar alternativas ou pergunta mínima; permitir confirmar/corrigir. Não transformar exemplos de TV/celular/recuperação de dados em categorias ativas sem verificar o catálogo.

IA somente se agregar valor: chamada explícita, validação, minimização de dados pessoais, orçamento, limite de chamadas, rate limiting e cache seguro quando apropriado. O código já possui fallback e tamanho limitado, mas os controles de consumo adicionais permanecem pendentes; não alegar proteção de rate limit própria por existir erro de quota do fornecedor.

Modalidades-alvo: presencial/in loco, bancada, retirada/entrega, remoto e híbrido. Devem ser atributos efetivamente ofertados e revisáveis; modos `direct`/`managed` não as substituem. Não garantir reparo remoto sem avaliação, disponibilidade ou preço não informado. Preservar matriz comercial e regras locais de evidência do CRM antes de qualquer ativação.

## 8. Contrato do funil universal

Reutilizar `openFreeHelp`/`FreeSearchHelp`/`AssistanceFunnel` e seus pontos existentes de abertura; não construir formulário independente para cada página. Conferir gatilhos de home, busca, perfil, cidade, especialidade, guia e contato antes de expandir outros.

Contexto desejado: origem/posicionamento imutáveis e sanitizados, técnico, IDs de serviço/especialidade, problema, equipamento, cidade IBGE/UF/bairro, modalidade e urgência realmente conhecidas. Não enviar texto sensível na URL, UTM, logs ou analytics; não sobrescrever rascunho editado. Saltar apenas etapas já confirmadas, permitir revisão.

Preservar rota, scroll, resultados, teclado, Escape e retorno de foco. Mobile deve respeitar teclado virtual, safe-area e área visível de ações; arrasto é opcional, não exigência. Fechamento deve preservar rascunho, não enviar dados. Persistência no servidor só no momento autorizado e com aviso verdadeiro. Reconciliar contato guiado e solicitação autenticada com IDs duráveis, idempotência, retry e estado de falha; não declarar integração com Sheets/CRM existente apenas por constar no contrato.

## 9. Resultados, ausência de cobertura e elegibilidade

Exibir apenas campos públicos autorizados e informações declaradas disponíveis: nome, imagem, serviços, cidade-base, cobertura, apresentação, operações e portfólio quando existente. Separar declaração, confirmação e ausência de dado. Aprovação cadastral não é certificação profissional. Sinais de presença/referral/pioneiro só podem ser exibidos quando retornados pelos mecanismos existentes; não inventar avaliações, selos, números ou distâncias.

Em ausência de cobertura, preservar alternativas já existentes e acrescentar futuramente ações coerentes: ampliar área, buscar cidade próxima com evidência, especialidade relacionada, modalidade ofertada ou orientação. Não prometer que técnico de outro estado atende a cidade. Registrar demanda não atendida sem identificar visitante em analytics e sem criar lead privado automaticamente.

## 10. Analytics, administração e privacidade

Contrato-alvo de eventos: `search_started`, `search_completed`, `search_no_results`, `triage_started`, `triage_completed`, `specialty_suggested`, `specialty_confirmed`, `specialty_corrected`, `location_selected`, `service_modality_selected`, `technician_profile_viewed`, `contact_funnel_opened`, `contact_funnel_step_completed`, `contact_funnel_completed`, `request_created`, `whatsapp_clicked`.

Esses nomes são **planejados**, não declaração de registro atual. Eventos existentes incluem `project.technician_filter_used` e `project.problem_triaged`; fazer inventário de outros gatilhos antes de mapear os nomes, sem emitir duplicados. `recordSearch` tem consentimento; o gatilho `project.problem_triaged` no assistente não verifica consentimento localmente e precisa revisão antes de declarar analytics universalmente consentido.

Não enviar problema livre, endereço, contato, identidade, tokens ou coordenadas a analytics. Deduplicar por ação lógica; diferenciar início, sucesso, falha, busca sem resultados e página vazia. Clique em WhatsApp não prova envio, recebimento ou aceite. Administração deve reutilizar filas existentes para agregações de cidades/categorias/filtros, modalidades, demanda sem cobertura e conversões mensais, com autorização no servidor/RLS; proibir consultar dados privados por cliente público.

## 11. Lacunas reais e prioridades

1. Reconciliar vocabulário local/editorial com catálogo ativo e seleção universal; cidade/categoria/serviço da busca ainda não reutilizam uniformemente os seletores pesquisáveis existentes.
2. Formalizar filtros de cobertura/raio/urgência/modalidades somente após identificar atributos reais e contratos. Não há evidência de cálculo de distância nem enum de modalidades técnicas no handler atual.
3. Completar confirmação/correção e ambiguidade na triagem; implementar controles de consumo/abuso sem tornar busca dependente da IA.
4. Completar contexto imutável/atribuição sanitizada e preservar escolhas no funil; reconciliar `contact_messages` e `service_requests` com idempotência e histórico sem duplicar sistemas.
5. Aperfeiçoar alternativas do vazio já existente, sem prometer cobertura nem classificar outras localidades como locais.
6. Completar analytics consentido, filtros avançados e semântica de total/página; eventos de funil, modalidade e conversão não comprovados como implantados.
7. Homologar contratos/RPCs no Supabase dedicado e contas reais apenas em rodada autorizada; esta revisão não acessou dados de clientes.
8. Revisar metadata por folha em rodada SEO própria: busca e home possuem head; root ainda contém imagem social e index não declara imagem própria, divergência a tratar sem alterar runtime nesta rodada.

## 12. Aceite e sequência de micro-rodadas

### Rodada 1 — entrega atual
- Preservar integralmente especificação e contratos existentes.
- Inventariar caminhos e referências reais; distinguir código, proposta SQL, homologação e produção.
- Consolidar regras, lacunas e critérios; registrar testes e situação Git sem fabricar commit.
- Não alterar aparência, rotas, schema, tarifas, dados, integrações ou publicar.

### Rodada 2 — seleção contextual implementada no ambiente local
- Reutilizar os seletores existentes para busca de categoria/serviço e município/UF, sem novo catálogo ou dependência.
- Preservar links profundos, aliases compatíveis, reset de página e par município/UF; confirmar atributos de cobertura/ranking existentes.
- Cobrir com testes: acentos/caixa, seleção inequívoca, cidade homônima/UF, troca de UF, edição, vazio/falha de catálogo, cobertura fora da cidade-base e ordenação antes da paginação.
- QA funcional de busca em 390/768/1440, teclado, reduced motion e lista extensa. Nenhuma alteração SQL se atributo faltar: registrar proposta e aguardar autorização.
- Modalidades/triagem ficam na Rodada 3; não deslocá-las automaticamente para Rodada 2.

Rodada 3: triagem/modalidades/fallbacks. Rodada 4: funil universal/contexto. Rodada 5: cartões/alternativas/conversão. Rodada 6: analytics/admin/homologação. Parar após cada rodada; publicação apenas com autorização e gates próprios.

## 13. Evidências desta rodada e limitações

- Leitura do documento integral e dos caminhos detalhados no inventário; nenhuma revisão geral de integrações externas.
- Comando executado: `bun run test` (script real do projeto: `vitest run`). Resultado: **183 arquivos de testes aprovados, 929 testes aprovados**, duração **75,11s**, início **05:29:55 UTC em 28/11/2026**. Log local: `/tmp/pilar1-tests.log` (temporário, não garantia permanente).
- Observabilidade: últimas entradas lidas às 05:29:21 e 05:29:43 UTC indicaram `build OK`; não foi executado build/typecheck manual. Erros anteriores de árvore de rotas estavam no histórico, não no último sinal.
- Referência pública obtida por leitura: `git ls-remote https://github.com/hrq16000-a11y/encontreumtecnico.git HEAD` retornou `872af048955b49783db2cf6db35adbcf38a4af4b`.
- Referência local observada durante o levantamento: `35880ba11c8049422e9609e9d1f0b512ab47ea51` (o ambiente pode salvar commits automaticamente). Remotos locais são da plataforma, não o repositório oficial diretamente; não registrar URLs autenticadas.
- **Não foi feito commit, push, merge ou deploy pelo agente. Sincronização do contrato no GitHub não foi confirmada.** Verificar presença do arquivo no repositório oficial e SHA antes de afirmar entrega remota.
- Root `AGENTS.md` já está acima do orçamento de edição (10.929/10.240 bytes). Nenhuma regra do proprietário foi cortada: governança complementar em `docs/AGENTS.md`. Vinculação no root permanece pendente de espaço autorizado; não contornar o limite nem reescrever instruções do proprietário.
- Não se verificaram login real, gráficos autenticados, chamadas IA, WhatsApp, produção HTTP ou estado ativo das RPCs. Não houve envio de pedido nem dados fictícios.
- `bun.lock` e `src/routeTree.gen.ts` já apareciam alterados pelo ambiente antes da criação do contrato; não são mudanças documentais deliberadas e não foram editados pelo agente.
- Skills: `0web-skill-router` classificou o trabalho como `docs`; design/motion/CRO e visual QA não se aplicam porque não houve alteração de UI. Sem instalação, execução ou adoção de skill externa.

## 14. Evidências da Rodada 2 — 28/11/2026

- Home e `/tecnicos`: reutilização de `SearchableChoice` para categoria/UF e serviço no diretório; `SearchMunicipalityChoice` consulta o catálogo existente por UF, confirma nome/UF e mantém busca manual se indisponível. Não cria cadastro, tabela, catálogo paralelo nem biblioteca.
- O autocomplete limita sugestões por meio do ranking existente, ignora acentos/caixa e só troca valor após confirmação. A busca conserva parâmetros canônicos, validação existente, cobertura, paginação e prioridade regional. A UF pode ser localizada por nome ou sigla.
- O funil existente recebe serviço legível, cidade/UF/bairro e captura pathname/posicionamento de abertura sem query/hash. Rascunho editado e etapa prevalecem ao reabrir. Atribuição durável no CRM, UTM e reconciliação contato/solicitação não foram implementadas nesta rodada.
- Testes: `bun run test` → **184 arquivos e 936 testes aprovados**, duração **108,55s**. Cobertura específica inclui confirmação por teclado sem acentos com 110+ opções, troca de UF, Escape, inexistência, fallback manual e precedência do rascunho. A suíte preserva testes de cobertura e paginação.
- Playwright em **390/768/1440**, reduced motion: home seleciona CFTV + São José dos Pinhais/PR; diretório carrega quatro links de perfis públicos na página, com grupos regionais preservados; serviço confirmado gera `servico=instalacao-cameras` na URL. Não interpretar quatro links como total nacional ou disponibilidade local.
- Botão contextual real abre atendimento sobre a URL de resultados; rascunho recuperado ao reabrir, foco devolvido ao gatilho, sem overflow horizontal nem erros de página. **Zero POSTs para contact_messages/service_requests** no QA. Não foram testados pedidos autenticados nem envio final, fora desta micro-rodada.
- Observabilidade: último sinal consultado `build OK` em 05:45:20 UTC; sem build/typecheck manual.
- Home e diretório receberam títulos CFTV/informática. Todas as rotas de conteúdo possuem head explícito; revisão completa de imagens sociais permanece escopo SEO separado, com herança existente preservada.
- HTTP: sitemap local e oficial `https://www.encontreumtecnico.com.br/sitemap.xml` respondem **200**, XML sitemapindex válido com quatro partes; robots oficial indica esse sitemap. Nenhuma substituição do sitemap nem submissão ao Google. Sem notícias jornalísticas elegíveis identificadas, não foi fabricado XML News.
- Publicação **não executada**: HEAD local observado `f7759e86f745ff38342096fb5ac7f93705e61eac`, HEAD oficial `92380df35a7a42008369a4f7723275c116677cd2`; igualdade/sincronização, PR/CI, SHA de release, rollback e Vercel READY não comprovados. Não substituído o fluxo Vercel por Lovable Publish.

## Anexo A — especificação integral enviada pelo proprietário

O conteúdo abaixo é reprodução integral do arquivo enviado, preservado como fonte normativa. Seus itens de implementação são requisitos, não alegações de funcionalidades entregues.

# ENCONTRE UM TÉCNICO — PILAR 1

DESCOBERTA, BUSCA CONTEXTUAL E TRIAGEM INTELIGENTE
1. Missão
Estruturar, aperfeiçoar e consolidar completamente a experiência de descoberta, busca, triagem e solicitação de atendimento do Encontre um Técnico.

O portal deve ajudar o cliente a encontrar o profissional adequado ao seu problema, considerando especialidade, localização, modalidade de atendimento e cobertura geográfica.

O posicionamento institucional deve permanecer fundamentado em:

Valorização do profissional.
Confiança.
Proximidade.
Transparência.
Liberdade de negociação.
Ausência de leilão de serviços.
Ausência de precarização profissional.
Contato direto entre cliente e técnico.
Preservação das regras comerciais existentes.
Não transformar o portal em um marketplace tradicional de disputa por menor preço.

2. Preservação da arquitetura existente
Antes de implementar, consulte o código, os componentes, as tabelas, as funções e os contratos existentes.

Consulte especialmente:

AGENTS.md
docs/CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md
Documentação do catálogo de técnicos.
Documentação de cobertura geográfica.
Documentação do funil de atendimento.
Documentação das regras comerciais.
Repositório:

hrq16000-a11y/encontreumtecnico

Domínio oficial:

https://www.encontreumtecnico.com.br

Não reconstruir funcionalidades existentes.

Não criar outro banco de dados.

Não duplicar o funil de atendimento.

Não criar um segundo catálogo de especialidades.

Não modificar a LP2 sem necessidade comprovada.

3. Busca contextual e geolocalizada
Criar ou aperfeiçoar um motor unificado de busca de profissionais.

Critérios de busca
Permitir que o visitante encontre técnicos por:

Problema apresentado.
Equipamento.
Especialidade.
Subespecialidade.
Tipo de serviço.
Estado.
Município.
Bairro, quando disponível.
CEP, quando aplicável.
Raio de atendimento.
Modalidade de atendimento.
Urgência.
Cobertura geográfica.
Exemplos de pesquisa
Meu notebook não liga.
Preciso instalar câmeras de segurança.
Minha impressora não imprime.
Minha internet cai constantemente.
Meu computador está muito lento.
Minha televisão está sem imagem.
Preciso configurar uma rede empresarial.
Meu celular não carrega.
Preciso recuperar arquivos.
Preciso de suporte remoto.
O visitante não deve precisar conhecer termos técnicos para encontrar o profissional adequado.

Campos inteligentes
Todos os campos de seleção extensos devem permitir:

Digitação.
Pesquisa instantânea.
Autocomplete.
Sugestões contextuais.
Seleção por teclado.
Seleção por toque.
Correção de termos comuns.
Tratamento de acentos.
Reconhecimento de sinônimos.
Preenchimento automático contextual.
Evitar listas extensas que obriguem o usuário a rolar centenas de opções.

Utilizar componentes reutilizáveis e acessíveis.

4. Geolocalização e cobertura inteligente
A localização deve considerar a cobertura real informada pelos profissionais.

Localização do cliente
Permitir:

Informar manualmente cidade e UF.
Pesquisar município.
Informar bairro opcionalmente.
Utilizar localização do dispositivo mediante autorização.
Corrigir localização identificada.
Alterar localização durante a navegação.
Utilizar referências oficiais de municípios, preferencialmente IBGE.

Não tratar DDD como localização exata.

Não exigir endereço residencial completo na etapa inicial.

Cobertura profissional
Considerar:

Cidade-base.
Municípios atendidos.
Regiões atendidas.
Raio de deslocamento.
Atendimento presencial.
Atendimento remoto.
Atendimento em bancada.
Retirada e entrega.
Deslocamento informado pelo profissional.
Disponibilidade declarada.
Distinguir claramente:

Técnico localizado na cidade.
Técnico que atende a cidade.
Técnico localizado em município próximo.
Técnico disponível para atendimento remoto.
Não inventar distâncias, disponibilidade ou cobertura.

Ordenação dos resultados
Priorizar:

Compatibilidade com o problema.
Especialidade adequada.
Cobertura confirmada.
Proximidade geográfica.
Modalidade compatível.
Elegibilidade pública.
Critérios de prioridade já existentes no portal.
Aplicar a ordenação antes da paginação.

Não utilizar menor preço como critério dominante.

5. Triagem inteligente do problema
Criar uma camada de interpretação contextual integrada ao catálogo existente.

O cliente deve conseguir descrever o problema em linguagem natural.

Fluxo esperado
Cliente descreve o problema.
Sistema identifica possíveis equipamentos e categorias.
Sistema sugere a especialidade adequada.
Sistema apresenta perguntas complementares somente quando necessário.
Cliente confirma ou corrige a sugestão.
Sistema identifica modalidades de atendimento compatíveis.
Sistema apresenta profissionais elegíveis.
Exemplos
Descrição do cliente	Sugestão inicial
Notebook não liga	Manutenção de notebooks
Internet cai constantemente	Redes e conectividade
Câmera não grava	CFTV e segurança eletrônica
Impressora puxa papel errado	Manutenção de impressoras
Computador muito lento	Suporte e manutenção de computadores
Televisão sem imagem	Assistência técnica de televisores
Preciso recuperar arquivos	Recuperação de dados
Preciso configurar servidor	Infraestrutura e servidores
As sugestões devem ser tratadas como orientação inicial, não como diagnóstico definitivo.

Quando houver ambiguidade, apresentar alternativas relevantes.

Inteligência progressiva
Priorizar inicialmente:

Catálogo canônico.
Taxonomia existente.
Palavras-chave.
Sinônimos.
Regras contextuais.
Correspondência semântica disponível.
Avaliar integração com IA somente quando agregar valor real.

Se utilizar AI Gateway ou outro modelo:

Controlar consumo.
Utilizar cache quando apropriado.
Limitar chamadas.
Aplicar rate limiting.
Evitar chamadas a cada tecla digitada.
Proteger informações pessoais.
Implementar fallback determinístico.
Não tornar a busca dependente de IA.
Não inventar profissionais, serviços, preços ou diagnósticos.

6. Modalidades de atendimento
Estruturar modalidades de atendimento como atributos reais do catálogo profissional e da triagem.

Atendimento presencial — In loco
O profissional se desloca até o cliente.

Atendimento em bancada
O equipamento é levado até o estabelecimento ou local de trabalho do profissional.

Retirada e entrega
O profissional oferece logística de retirada e devolução do equipamento.

Atendimento remoto
O atendimento pode ocorrer por acesso remoto, orientação ou suporte online.

Atendimento híbrido
O atendimento pode começar remotamente e evoluir para uma visita ou atendimento em bancada.

Comportamento esperado
A triagem deve sugerir modalidades compatíveis com o problema.

O cliente deve conseguir confirmar ou alterar sua preferência.

Os resultados devem considerar as modalidades efetivamente oferecidas pelos profissionais.

Não garantir que determinado problema possa ser resolvido remotamente sem avaliação profissional.

Não inventar preços de deslocamento ou atendimento.

Preservar a distinção entre o valor do serviço técnico e eventuais tarifas de indicação ou acesso ao contato previstas nas regras comerciais do portal.

7. Funil universal de solicitação — Modal e Bottom Sheet
Consolidar o funil existente em uma experiência universal e contextual.

Desktop
Utilizar modal acessível, integrado à página atual.

Mobile
Utilizar bottom sheet ou modal responsivo, respeitando teclado virtual, altura disponível e navegação.

Pontos de abertura
O mesmo motor deve funcionar a partir de:

Home.
Busca.
Lista de técnicos.
Perfil profissional.
Página de cidade.
Página de especialidade.
Página de problema.
Página de preços.
Guias.
Artigos.
Página de contato.
CTA de suporte.
Barra inferior mobile.
Não criar formulários independentes para cada página.

Preservação de contexto
Ao abrir o funil, preencher automaticamente, quando disponíveis:

URL de origem.
Página de origem.
Técnico selecionado.
Especialidade.
Subespecialidade.
Equipamento.
Problema.
Município.
UF.
Bairro.
Modalidade de atendimento.
Origem de tráfego.
Campanha.
UTM.
Contexto da pesquisa.
Não perguntar novamente informações já fornecidas pelo visitante.

Não redirecionar o cliente desnecessariamente para uma página genérica.

Ao fechar o modal, preservar a posição de rolagem, os filtros e os resultados anteriores.

Etapas adaptativas
O funil deve solicitar apenas as informações necessárias ao contexto.

Etapas possíveis:

Qual é o problema?
Onde precisa de atendimento?
Qual modalidade prefere?
Qual a urgência?
Como podemos entrar em contato?
Revisar e confirmar.
Quando alguma informação já estiver disponível, pular ou preencher automaticamente a etapa correspondente.

8. Jornada ideal do cliente
A experiência deverá seguir esta lógica:

Cliente acessa o portal → descreve o problema → confirma a especialidade → informa a localização → identifica a modalidade adequada → visualiza profissionais compatíveis → seleciona um profissional ou solicita orientação → abre o funil contextual → confirma a solicitação → recebe feedback claro.

O cliente deve conseguir pesquisar diretamente, sem passar obrigatoriamente pela triagem.

O fluxo deve ser progressivo, flexível e não burocrático.

9. Resultados e cartões de profissionais
Aperfeiçoar os resultados existentes para facilitar a escolha consciente.

Apresentar, quando disponíveis e autorizados:

Nome profissional.
Foto ou logotipo.
Especialidade.
Subespecialidades.
Cidade-base.
Cobertura informada.
Modalidades de atendimento.
Experiência informada.
Apresentação resumida.
Disponibilidade declarada.
Portfólio.
Acesso ao perfil.
CTA contextual.
Diferenciar visualmente informações confirmadas, declaradas e não informadas.

Não inventar:

Avaliações.
Certificações.
Selos de verificação.
Disponibilidade em tempo real.
Quantidade de serviços realizados.
Distâncias.
Preços.
Não expor contatos privados fora das regras comerciais vigentes.

10. Ausência de resultados e alternativas
Quando não houver profissionais compatíveis, não apresentar uma página sem saída.

Oferecer alternativas:

Ampliar a região.
Pesquisar municípios próximos.
Consultar especialidades relacionadas.
Considerar atendimento remoto.
Alterar modalidade.
Solicitar orientação.
Registrar interesse em atendimento na região.
Explicar claramente quando não houver cobertura confirmada.

Registrar demandas não atendidas para identificar oportunidades de expansão da rede.

Não fabricar resultados.

11. Integração com o painel administrativo
Reutilizar a estrutura administrativa 360° existente.

Garantir que o administrador possa consultar, conforme os recursos existentes:

Problemas mais pesquisados.
Especialidades mais procuradas.
Municípios com maior demanda.
Municípios sem cobertura.
Modalidades mais solicitadas.
Pesquisas sem resultados.
Solicitações iniciadas.
Solicitações concluídas.
Origem das solicitações.
Abandono por etapa.
Conversões por especialidade.
Conversões por município.
Integrar ao motor de solicitações e CRM existente.

Não criar outro painel administrativo.

12. Analytics e observabilidade
Aproveitar o analytics existente.

Registrar eventos relevantes:

search_started
search_completed
search_no_results
triage_started
triage_completed
specialty_suggested
specialty_confirmed
specialty_corrected
location_selected
service_modality_selected
technician_profile_viewed
contact_funnel_opened
contact_funnel_step_completed
contact_funnel_completed
request_created
whatsapp_clicked
Evitar eventos duplicados.

Não enviar informações pessoais ou descrições sensíveis para plataformas de analytics.

Distinguir abertura do WhatsApp de mensagem efetivamente enviada.

13. Design engineering e experiência premium
Aplicar os princípios de design já documentados no projeto.

Priorizar:

Mobile-first.
Hierarquia visual.
Componentes consistentes.
Ícones Lucide.
Autocomplete inteligente.
Feedback imediato.
Microinterações úteis.
Transições naturais.
Skeletons.
Estados vazios úteis.
Acessibilidade.
Navegação por teclado.
Motion funcional.
prefers-reduced-motion.
Eliminar aparência genérica.

Não adicionar animações pesadas ou elementos decorativos que prejudiquem a busca.

Validar em:

390px.
768px.
1440px.
14. SEO e descoberta orgânica
Integrar a experiência de descoberta às páginas públicas existentes.

Aproveitar:

Páginas de cidades.
Páginas de especialidades.
Páginas de problemas.
Páginas de equipamentos.
Guias.
Perfis profissionais.
Links internos contextuais.
Preservar SSR, URLs existentes, canonical e sitemap.

Evitar indexação indiscriminada de combinações de filtros.

As páginas públicas devem permanecer acessíveis e compreensíveis sem depender da execução do assistente de IA.

15. DOCUMENTAÇÃO PERMANENTE NO GITHUB
Registrar integralmente este pilar no repositório oficial.

Criar ou atualizar:

docs/CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md

Atualizar:

AGENTS.md

Complementar, quando necessário:

docs/CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md

A documentação deverá conter:

Objetivos.
Regras de negócio.
Arquitetura.
Jornada do cliente.
Taxonomia.
Modelo de cobertura.
Modalidades de atendimento.
Contrato de busca.
Contrato de triagem.
Contrato do funil contextual.
Componentes reutilizáveis.
Integrações.
Eventos de analytics.
Regras de privacidade.
Critérios de elegibilidade.
Critérios de ordenação.
Estados vazios.
Fallbacks.
Critérios de aceitação.
Funcionalidades existentes.
Funcionalidades pendentes.
Decisões permanentes.
Evidências de implementação.
Documentar também os caminhos reais dos componentes, serviços, tabelas e funções utilizados.

Não documentar funcionalidades planejadas como se estivessem implementadas.

Integrar a documentação à estrutura de segundo cérebro do projeto, caso já exista.

16. EXECUÇÃO EM MICRO-RODADAS
Rodada 1 — Contrato e estrutura
Identificar os componentes existentes.
Mapear o fluxo atual.
Consolidar a arquitetura.
Documentar o pilar no GitHub.
Definir lacunas reais.
Reutilizar o máximo possível.
Rodada 2 — Busca e geografia
Busca contextual.
Autocomplete.
Taxonomia.
Localização.
Cobertura.
Ordenação.
Rodada 3 — Triagem e modalidades
Interpretação do problema.
Sugestão de especialidade.
Perguntas adaptativas.
Modalidades de atendimento.
Fallbacks.
Rodada 4 — Funil universal
Modal desktop.
Bottom sheet mobile.
Preenchimento contextual.
Preservação da navegação.
Integração com solicitações.
Rodada 5 — Resultados e conversão
Cartões profissionais.
Compatibilidade.
Estados vazios.
Alternativas.
CTAs.
Aperfeiçoamento visual.
Rodada 6 — Integração e homologação
Analytics.
Integração administrativa.
Validação funcional.
Responsividade.
Acessibilidade.
Documentação final.
Evidências.
Publicação após validação.
17. REGRAS DE EFICIÊNCIA PARA O LOVABLE
Não utilizar Max Mode.
Não executar todas as rodadas simultaneamente.
Não reconstruir páginas existentes.
Não criar dependências desnecessárias.
Não duplicar sistemas.
Não realizar auditorias gerais repetitivas.
Não consumir créditos com funcionalidades comprovadamente concluídas.
Não repetir informações já documentadas.
Priorizar componentes reutilizáveis.
Trabalhar em tarefas pequenas.
Validar cada etapa antes de avançar.
Sincronizar as alterações e a documentação com o GitHub.
Não executar outras sugestões automáticas da fila do Lovable.
Não publicar alterações não validadas.
18. ORDEM DE EXECUÇÃO IMEDIATA
Execute exclusivamente a Rodada 1 neste momento.

Estruture o contrato completo do Pilar 1, aproveitando a arquitetura existente e registrando permanentemente as decisões no GitHub.

Identifique quais funcionalidades já existem, quais precisam de aperfeiçoamento e quais realmente precisam ser implementadas.

Entregue:

Arquitetura consolidada.
Documentação registrada.
Arquivos modificados.
Commit ou evidência de sincronização com o GitHub.
Funcionalidades reaproveitadas.
Lacunas reais.
Escopo objetivo da próxima rodada.
Não avance automaticamente para as demais rodadas.

O objetivo é consolidar um motor inteligente, universal, contextual e reutilizável de descoberta e triagem, sem comprometer o posicionamento comercial, a privacidade ou a infraestrutura existente do Encontre um Técnico.

## Registro incremental — Rodada 5 (29/11/2026)
- Alterações propostas nesta micro-PR: `src/components/technician-search-card.tsx` identifica cidade-base, cobertura estadual declarada e raio informado independentemente de municípios adicionais; não interpreta raio como distância até o cliente. `src/lib/technician-local-ranking.ts` valida UF no rótulo de correspondência municipal (inclusive homônimos), sem alterar ranking. `src/routes/tecnicos.index.tsx` apresenta rótulos também em busca geográfica estrita e ação explícita de ampliação para a UF que conserva especialidade/serviço e limpa cidade/bairro/região, resetando a página; alternativas continuam separadas.
- Sem alteração de dados, LP2, pagamentos ou catálogo. Não há evidência de modalidades técnicas persistidas para todos os perfis; não se oferecem filtros ou promessas de atendimento remoto/coleta sem declaração real. Testes de regressão incluídos; CI, QA responsivo e publicação ainda devem ser confirmados. Copy e hierarquia mantêm marca e foco na escolha, sem motion novo.


## Registro incremental — Rodada 6 (29/11/2026)

- `src/lib/discovery-analytics.ts` centraliza a checagem de consentimento (inclusive storage indisponível e SSR), a lista de propriedades permitidas e o encaminhamento best-effort pelo bridge existente `window.__lovableEvents`. Os nomes lógicos usam prefixo `project.` no provedor; o registro de schemas em `.lovable/events.json` preserva também os contratos antigos. Nenhum script, chave ou provedor novo foi instalado. A disponibilidade do bridge e a entrega real de eventos em produção precisam de confirmação; presença de instrumentação não equivale a persistência externa.
- Busca: `src/routes/tecnicos.index.tsx` registra somente a primeira página após os filtros estabilizarem, sem contar paginação como nova pesquisa; o banco existente continua recebendo quantidade de perfis da página, nunca total nacional. `prepareSearchAnalytics` em `src/lib/search-analytics.ts` limita categoria ao catálogo ativo, cidade a correspondência nome/UF IBGE e região às cinco macrorregiões oficiais. Bairro, endereço, texto livre, IDs pessoais, descrição, nome, telefone, query/UTM e coordenadas são excluídos. `search_no_results` distingue zero perfis locais de zero resultados absolutos via flags, sem prometer ausência definitiva de atendimento.
- Eventos instrumentados: search_started (ações explícitas na Home/diretório), search_completed, search_no_results, triage_started, triage_completed, specialty_suggested, specialty_confirmed, location_selected (seleção explícita da Home/diretório), technician_profile_viewed (sem ID no payload), contact_funnel_opened, contact_funnel_step_completed (avanço explícito uma vez por abertura), contact_funnel_completed, request_created (somente após confirmação de persistência, com record_kind contact_message ou service_request), whatsapp_clicked (apenas clique, não mensagem enviada). Os dois últimos registros não são equivalentes a aceite do profissional. Não há atribuição durável, denominador de conversão ou medida de abandono global. specialty_corrected e service_modality_selected dependem de seleção/correção explícita de triagem e de modalidades técnicas persistidas; não inferir eventos.
- Administração: `src/components/search-metrics.tsx` mantém RPC admin_search_metrics e acrescenta contagem exata de registros consentidos com result_count=0 nos últimos 30 dias através da RLS existente, separadamente do RPC; falha mostra indisponibilidade, não zero fabricado. Histórico usa contagem da página, não cobertura ou conversões. Não existe agregação persistente de eventos de etapa/modalidade nem integração nova entre contact_messages e service_requests. Requer autorização para contrato de persistência/RLS, métricas agregadas e homologação autenticada isolada; nenhum SQL, mudança de schema ou acesso a dados pessoais foi realizado nesta rodada.
- LP3: apenas os dois gatilhos analíticos antes sem consentimento recebem guarda de privacidade (exceção essencial permitida por docs/LP3_HOME_CONGELADA.md), sem alteração de UI, conteúdo, canonical ou assets. LP2 preservada. Reutilização da infraestrutura existente sem Lovable/Max, dependências ou novos bancos.
- Testes direcionados em `src/lib/discovery-analytics.test.ts` e `src/test/search-analytics.test.ts`: consentimento negado/ausente, whitelist, dados privados, falha de storage/provider, semântica de criação vs clique, catálogo/UF e paginação. CI e publicação devem ser confirmados por SHA/run/deployment; homologação 390/768/1440 e integração autenticada não devem ser declaradas aprovadas sem evidência.


### Evidência de integração e publicação — 29/11/2026

- PR #521 integrada por squash em `64b28d52976847ae4157c6073b49cc9f87c04c78`; HEAD homologado `413fa7729cfcfa01785f7b1935978341dc3ac1f9`. **29/29 workflows SUCCESS**. CI run [46222718818](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46222718818): 188 arquivos de testes, 965 testes aprovados e build aprovado. O primeiro HEAD falhou por noPropertyAccessFromIndexSignature; corrigido sem afrouxar gates.
- Traslado incremental dos diffs das PRs #515 e #518 (Rodadas 4 e 5) mais a Rodada 6: 26 arquivos; patches de R4/R5 conferidos como idênticos à main e preservadas diferenças operacionais de Production em perfil e área do cliente. Release `8d78a99a692ea4597700dd77faf4b06b2cddb294`, preview READY `dpl_44r6gtXz86CjmFSY1SZQmoigV5Qm`, Production READY `dpl_EnTyfSa8os34Z6kgqWS98VyYbRwH`. Os quatro aliases principais apontaram para esse deployment. Rollback preservado: `dpl_8UtvAD6QioPoga3RzTjByUKWuWig` (LP3 publicada).
- HTTP de preview e do domínio oficial: /, /lp2, /lp3, /tecnicos com filtros Impressoras + Curitiba/PR e /sitemaps/base.xml responderam 200. LP3 com marker de snapshot, canonical próprio, index/follow e presença no sitemap; não significa indexação efetiva. Sem alteração visual da LP3 ou LP2.
- Smoke interativo pós-deploy: Curitiba/PR e Impressoras abriram modal sem sair da busca, categoria/cidade preenchidas, Escape devolveu foco ao CTA, ampliação explícita para PR removeu cidade/bairro e conservou especialidade, resultando em perfil público com cidade-base identificada. Viewport observado de 1348px sem overflow horizontal. Nenhuma solicitação ou WhatsApp real enviada. Smoke Chromium [46222718929](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46222718929) passou em 320/375/390/768 **sobre o portal que estava no ar antes do deploy final**; não atribuir o teste de todas essas larguras nem 1440px à nova release. QA responsivo integral pós-publicação e painel autenticado permanecem pendentes.
- Seis micro-rodadas com alterações integradas/publicadas nesta sequência. Não confundir encerramento da sequência com cumprimento de todo o escopo ideal: instrumentação via bridge opcional não prova recepção dos eventos; métricas de funil por etapa, conversão, origem, demandas locais sem cobertura, modalidades efetivas persistidas e reconciliação CRM exigem contrato e homologação dedicados. Não foram executados SQL, migrations, RLS, env, DNS, pagamentos, novos bancos ou fila Lovable.

## Homologação H1 — ranking global e cobertura municipal (29/11/2026)

- `src/lib/technicians.functions.ts`: o modo nacional e buscas sem localização válida passam a usar o mesmo coletor paginado já existente para ranking regional. As duas fontes públicas são reunidas, a elegibilidade é aplicada, UUIDs repetidos são descartados (preferência pelo perfil público cadastrado já elegível), os sinais de prioridade existentes são ordenados e só então é selecionada uma página de 100. Sem localização válida, a área de ranking é vazia; não há distância inferida nem preferência por preço. Mantém o limite defensivo de 50 mil por fonte, sem prometer desempenho nessa escala. Em escala maior, particionamento de ranking no banco exige outra revisão autorizada.
- Na busca municipal estrita, o catálogo IBGE resolve IDs e pares cidade/UF; correspondência exata prevalece sobre nomes parciais. O servidor revalida o retorno das duas fontes, inclusive os predicados separados do RPC administrativo: nome homônimo fora da UF não prova cobertura, ID de município atendido pode confirmar outra UF, e atendimento estadual declarado exige município correspondente no catálogo. Busca manual sem correspondência exata mantém fallback de texto; não inventa cobertura estadual. Não altera modalidades, bairro/região avançados, disponibilidade, raio declarado, regras comerciais, moderação nem RPC/schema do banco.
- Regressões dirigidas: `src/lib/technician-proximity-ranking.test.ts` (prioridade na página posterior, fontes combinadas, revogação, 708 resultados sintéticos sem duplicidade, página final); `src/lib/technician-city-coverage-search.test.ts` (homônimos, nomes semelhantes, cobertura de outra UF, cobertura estadual e cidade inexistente). São fixtures isoladas, não registros reais. A homologação e publicação dependem do CI e smoke HTTP; cobertura operacional, modalidades persistidas e escala continuam critérios separados.

### Evidências finais H1 — 29/11/2026

- PR [#526](https://github.com/hrq16000-a11y/encontreumtecnico/pull/526), HEAD `e6fc62e4bc873565a61fbb0bd15b881773c84ab1`, integrada por squash em `c207268964aa5aae2615b2ebc47aea63a6a1539f`; **9/9 workflows SUCCESS**, incluindo [CI 46224974559](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46224974559) (testes/build) e ranking regional 46224974589 (testes específicos, build e TypeScript).
- Release incremental `a20b0ab6bb111edc29c09947a27f7e08e68037d2`, em cima do Production READY `3838cecec3746abef0e89fece60c8ce6fb48c451`: somente três arquivos de runtime/regressão; patch-id idêntico ao validado na PR, preservada a guarda operacional exclusiva da produção. Production **READY `dpl_8ZVvLRcP6jkP5yRxKjsTzDAA1edo`**, quatro aliases oficiais confirmados; rollback `dpl_Gpp4sRTJoyRyU9fEGKUKo4HoRMUx`.
- Smoke HTTP pós-publicação: busca nacional páginas 1 e 2, **100 cartões por página, 200 perfis distintos, zero interseção** na amostra; Impressoras/Curitiba/PR, LP2, LP3 e sitemap.xml com HTTP 200, canonical preservado, LP3 com marcador. Nenhuma solicitação real, dado privado ou SQL alterado.
- Checklist acumulado: **9/17 homologados** (o critério ordenação anterior à paginação foi aprovado). Cobertura geográfica permanece parcial quanto à cobertura operacional e cenários avançados/modalidades; não confundir teste do contrato declarado com inspeção de atendimento real ou garantia de disponibilidade. H2: modalidades efetivamente oferecidas. H3: funil/contexto. H4: persistência/CRM/segurança. H5: QA responsivo/acessibilidade.

## Homologação H2A — modalidades explícitas e orientação inicial (29/11/2026)

- Verificação somente de metadados no Supabase dedicado: `public.technicians` e `eut_moderation.admin_technician_records` não possuem campo de modalidades; a consulta de tabelas em `eut_profile_ops` retornou lista vazia. A proposta anterior de ficha operacional não constitui persistência instalada. Nenhum dado pessoal, SQL ou alteração no banco foi executado.
- Contrato reutilizado: `src/lib/service-modality-contract.ts`. Códigos permitidos: onsite, bench, pickup_delivery, remote, hybrid. Lista ausente, vazia ou inválida significa informação desconhecida; híbrido não implica outra modalidade. Bancada significa reparo com logística a combinar, não convite ao endereço particular. Transporte, ferramentas, especialidade e bio não comprovam modalidade.
- `suggestServiceModality` é orientação determinística, não diagnóstico: falhas físicas e conexão indisponível priorizam avaliação presencial/coleta; remoto é apresentado como possibilidade quando a descrição traz sinal positivo de viabilidade e atividade compatível. Ambiguidade requer confirmação. Sem chamadas extras a IA, persistência ou analytics de texto. `src/components/problem-assistant.tsx` consome a orientação; LP2/LP3 não alteradas.
- `PublicTechnician.service_modalities` em `src/lib/technicians.functions.ts` é opcional. A projeção administrativa pública existente aceita futuramente a lista, com allowlist e sem propagar conteúdo arbitrário. A consulta atual de cadastrados mantém suas colunas; não consulta coluna inexistente. `src/components/technician-search-card.tsx` e `src/components/public-technician-profile.tsx` apresentam explicitamente modalidades declaradas ou não informadas. Não altera eligibility, ranking, paginação, regras comerciais, contato nem disponibilidade.
- Testes isolados: `src/lib/service-modality-contract.test.ts`, `src/components/technician-search-card.test.tsx`, `src/components/public-technician-profile.test.tsx`. Aprovação de CI e publicação dependem de evidências próprias. Este trabalho não homologa o filtro por modalidade efetivamente oferecida.

### H2B — extensão persistente proposta, não autorizada/executada

1. Após autorização específica e revisão de contratos/RLS, acrescentar somente um atributo opcional `service_modalities` nos cadastros existentes (`public.technicians`, `eut_moderation.admin_technician_records`), com domínio fechado dos cinco códigos, valores únicos, ausência sem inferência e sem backfill fabricado. Não criar tabela, banco, cadastro ou catálogo paralelo.
2. Estender os fluxos já existentes do titular e do administrador (auditoria/motivo e checagem de concorrência no cadastro moderado); confirmar permissão do titular, integridade de identificadores e compatibilidade de clientes antigos que omitam o campo. Omitir não deve apagar escolhas anteriores. Não autorizar escrita anônima.
3. Somente após schema/RLS validados, estender a projeção pública de colunas de cadastrados e o RPC existente `eut_public_admin_technicians` preservando elegibilidade e projeção segura. Testar acesso anônimo, titular, terceiros e administrador em ambiente isolado, sem contatos privados ou dados reais.
4. Reutilizar o filtro de busca e o funil contextual existentes: preferência confirmada pelo cliente, filtro por declaração explícita anterior à paginação global, separar desconhecidos de resultados compatíveis e oferecer alternativas úteis (inclusive alterar modalidade). Híbrido não comprova oferta de remoto ou presencial isolado. Preservar cobertura real e jamais prometer disponibilidade/resolução.
5. Gates: validar adição e rollback compatíveis, testes de permissão/contrato e integração ponta a ponta com fixtures não produtivas, sem alterações nos registros existentes; então aprovar ativação e release. SQL/migration/deploy do schema exigem autorização específica segundo AGENTS.md. H2 continua parcial até persistência, oferta e seleção efetivamente verificadas.

### Evidências finais H2A — 29/11/2026

- [PR #529](https://github.com/hrq16000-a11y/encontreumtecnico/pull/529) integrado por squash em `6d85bdef4ff78d366d7cb1f865a6d8b75d36b485`; HEAD homologado `b9bcdd6e78dc04b2915a0eb963cb63ab112e9f36`, **19/19 workflows SUCCESS**, incluindo testes e build no [CI 46226192118](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46226192118). As verificações locais determinísticas também passaram.
- Release isolado a partir de produção H1 `a20b0ab6bb111edc29c09947a27f7e08e68037d2`, SHA `2c40ab1f162a1cadd2506eb359b7b94b4c1e979f`, com equivalência do patch nos seis arquivos existentes e inclusão dos dois arquivos de contrato/testes necessários. Preservado o guard de operações públicas e não incorporadas outras mudanças da main. Deploy `dpl_GdAFyBqmZEEFir4JMtAJ3Xv1MW9D` READY no domínio oficial; rollback anterior disponível.
- Produção: /tecnicos HTTP 200 e SSR com “Modalidades não informadas”; /lp2, /lp3, /sitemap.xml, /sitemaps/base.xml HTTP 200; LP2 e LP3 constam do sitemap base. Nenhuma alteração nas LPs nem SQL executado.
- Checklist acumulado: **9/17 homologados**, sete parciais e um pendente; modalidades passaram de pendentes para parciais, não aprovado. H2B requer autorização específica para a extensão do banco, acesso/QA isolado e integração antes de homologar oferta real. Ainda faltam H2B, H3, H4 e H5.

### H2B1 — persistência aditiva e titular (29/11/2026; proposta submetida à QA)
- Permissão de continuidade recebida para a extensão aditiva H2B descrita anteriormente, condicionada à validação isolada; sem preenchimento de registros existentes.
- Metadados conferidos no banco dedicado: os dois cadastros existem, o registro moderado é privado com RLS e o nativo tem guardas de titular/elegibilidade. A branch Supabase existente consta MIGRATIONS_FAILED; não criar outra branch paga ou usar produção como fixture.
- `docs/sql/eut-technician-modalities-h2b-proposal-20261129.sql`: duas colunas opcionais text[], restrições de códigos únicos, dimensão e nulos; nenhum backfill, UPDATE de registros existentes, remoção, RLS ou tarifa. Projeção administrativa pública reaproveita a definição ativa com proteção contra drift, adicionando apenas o campo permitido, sem alterar assinatura/ACL/elegibilidade. Novo RPC do titular reutiliza o padrão de ownership/conta operacional/papel/aprovação da cobertura e exige versão atual; não recebe outro ID.
- Gate SQL real em PostgreSQL 17 descartável: `.github/workflows/eut-technician-modalities-ephemeral.yml` e os dois arquivos de fixture/asserções em `docs/sql/tests/`. Reutiliza a infraestrutura de testes de CRUD; perfis e contatos sintéticos apenas no banco efêmero. A implantação do DDL dependerá desse gate e preflight. Reverter a aplicação web basta para interromper uso; não apagar declarações depois que houver uso.
- H2B2: edição de modalidade nos RPCs administrativos já existentes com motivo/auditoria e preservação por omissão, leitura administrativa, interface de declaração do titular e admin, projeção nativa e filtro global/UX antes da paginação. H2 segue parcial até esses itens e homologação funcional. Nenhuma alteração a LP2/LP3 nem deploy frontend necessário neste recorte de infraestrutura.

#### Evidências H2B1 — instalação confirmada em 29/11/2026
- PR #532 integrada em `9a5cad3d44603adf8c69876a646a7d4f84f3c0d5`, HEAD `cf9cb8eac62aab26bc74b8b2081b259b330b4a14`; **2/2 workflows SUCCESS** ([isolado PG17](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46227097402), [CI](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46227097368)). Ambos os bancos de teste e produção utilizam PostgreSQL 17; fixtures executadas somente no ambiente descartável.
- Supabase dedicado: migration registrada `20261129050039 eut_technician_modalities_h2b1`. Preflight: hash do RPC público `c87ebfdbc64ddd0a8e771e4d6a35b9dd` idêntico à definição revisada; duas colunas inexistentes antes da mudança e RLS ativa. Postflight somente agregados/metadados: 2 colunas anuláveis, 2 constraints validadas, RLS preservada, gravação anônima negada, EXECUTE autenticado permitido sob guardas do titular, escrita direta do registro moderado negada, leitura pública preservada, zero valores não nulos nos dois cadastros, projeção segura no smoke. Nenhum lead ou perfil de QA inserido na produção.
- Advisors: nenhuma categoria nova; contagem de SECURITY DEFINER autenticado +1 devido ao novo RPC intencional de titular, no padrão do RPC de cobertura existente, com identidade de sessão, papel, conta operacional, status aprovado e versão; não houve aumento de funções acessíveis a anon. A homologação da sessão real permanece isolada e integra H2B2; não confundir com gravação real já utilizada pelo portal.
- Produção web observada `7874771ba9fba862b16a3d9e1ebf9786ac9af0ff` READY `dpl_DaNZWWDyxso58TKFHeeouXEWDwtG` (alteração paralela externa à rodada); /tecnicos HTTP 200 com modalidades não informadas. Nenhum deploy web realizado nesta rodada. Checklist: 9/17 aprovados, 7 parciais, 1 pendente; H2B2 ainda precisa de UI, declaração no CRUD auditado, filtro e QA. Próxima execução deve preservar a produção atual e usar os contratos instalados.

### H2B2A — declaração do titular e filtro estrito de modalidade (29/11/2026)
- Reutilização da migration H2B1 já instalada. `src/components/service-modality-fields.tsx` oferece seleção explicitamente opcional; `src/components/technician-service-modality-editor.tsx` está na aba Minha cobertura de `src/routes/area-tecnico.tsx`, para perfil aprovado e proprietário exato. Carrega por ID e titular, usa `eut_set_my_technician_modalities` com revisão e confirma ID, versão e códigos em releitura. Falha/dúvida bloqueia repetição automática. Sem atribuição a perfis antigos. LP2 incorporada excluída do novo controle; LP3 congelada não alterada.
- `src/integrations/supabase/types.ts` incorpora a coluna nativa instalada; `src/lib/technicians.functions.ts` inclui projeção dos códigos allowlisted no perfil e catálogo nativo. A busca `/tecnicos?modalidade=remote` ou outros códigos canônicos aplica correspondência explícita nas duas origens antes da ordenação/paginação global. Desconhecidos e híbrido não são convertidos em remoto ou presencial. Cobertura, status, contatos e elegibilidade continuam sob os guardas existentes. Nenhum filtro implícito via triagem.
- `src/routes/tecnicos.index.tsx` oferece seletor opcional acessível, altera/reinicia página, mantém filtros anteriores e permite limpar somente modalidade caso vazio. `src/lib/legacy-archive-filters.ts` não apresenta arquivo histórico como modalidade confirmada. Canonical permanece /tecnicos, sem criar URLs indexáveis de filtros. `src/lib/discovery-analytics.ts` limita evento service_modality_selected ao código canônico e consentimento.
- QA: testes dirigidos de filtro das duas origens após limites de 500/200, híbrido/desconhecido, perfil, estados vazios, privacidade analítica, seleção do titular e releitura divergente. CI/deploy necessitam evidências próprias; não enviar solicitações nem gravar perfis reais em QA.
- H2B2B restante: estender exclusivamente o CRUD administrativo auditado (nativo e registry), com campo opcional, preservação por omissão, versão, motivo e releitura; validar autenticação isolada e integrar antes de aprovar a H2 inteira. Não incluir a extensão administrativa sem o teste SQL dedicado. Nenhum SQL novo nesta microetapa.
- Correção de gate: o preflight histórico falhava na base sem essa alteração, pois exigia a antiga consulta direta ao acervo e sitemap monolítico. Atualizado para verificar o RPC saneado estrito já instalado, proibir consulta direta, conferir ocultação do acervo sob filtro de modalidade e preservar o host/rotas do sitemap indexado; não desativar testes.

#### Evidências H2B2A — publicação confirmada em 29/11/2026
- [PR #533](https://github.com/hrq16000-a11y/encontreumtecnico/pull/533) integrada em `f6f3d705e6be74a933aa1816443e293ab6d8dabf`; HEAD validado `8c3003b315c362812992bc51335a1fd5b0c59942`, **27/27 workflows SUCCESS**. A correção do tipo do seletor e a preservação da chamada canônica de ranking foram aprovadas no último HEAD.
- Release `d70b33f0217750787dd704fb0e2dd6fbdf917ffe` sobre a produção READY anterior `c0110a67b98da087de13e99112c19fba83fea24f`, preservando a publicação paralela LP4. Diff dos 16 arquivos de runtime/testes/gate idêntico ao release preparado (`0d86716b5cad1bdd6f3273991dd015866bfe28e8`), SHA-256 de ambos `32b0f02256ec36de152149a118b9586120b9c4509302d9a47176fdc908b71b37`; preflight de paridade PASS no release final. Um único deployment `dpl_DEHAghRBRUDAX12eNHaifooAQDqE`, READY, alias oficial confirmado; rollback anterior `dpl_3YJJSDM92UuSakSNLk8oDPiGsmeW` disponível.
- Smoke HTTP/SSR no domínio oficial: /tecnicos 200 com seletor e modalidades não informadas; /tecnicos?modalidade=remote&prioridade=nacional 200, filtro estrito sem correspondências, estado vazio verdadeiro e opção de remover o filtro; canonical /tecnicos preservado. /lp2, /lp3, /lp4, /sitemaps/base.xml todos 200; LP2/LP3 presentes no sitemap. Nenhuma alteração nos arquivos dessas LPs nem nos contatos privados; não houve SQL adicional, envio de solicitação, preenchimento de modalidade fictícia ou escrita autenticada em produção.
- Checklist permanece **9/17 aprovados, 7 parciais, 1 pendente**: modalidade real tem persistência, declaração do titular, filtro e regressões validadas em código/SSR; homologação da gravação em sessão de QA e CRUD administrativo ainda pendentes (H2B2B). H3/H4/H5 permanecem no plano; nenhum avanço automático.

### H2B2B — modalidades no CRUD administrativo auditado (29/11/2026)
- Extensão proposta: `docs/sql/eut-technician-modalities-h2b2b-proposal-20261129.sql` reaproveita as assinaturas e ACL dos RPCs `eut_admin_technician_change`, `eut_admin_technician_record_save` e `eut_admin_identity_get`. Hashes das três definições ativas são guardas atômicas de drift; nenhuma tabela, RPC adicional, backfill, alteração de RLS ou publicação por modalidade. Novo campo opcional aceita apenas os cinco códigos canônicos: omissão preserva, lista vazia/null não indica oferta. Idempotência de importação preservada. Motivo, papel, confirmação de e-mail, versão, bloqueios, contatos e auditoria existentes permanecem.
- UI em `src/components/admin-technician-comprehensive-draft.tsx`, `admin-technician-manager.tsx` e `admin-technician-record-editor.tsx`. Reutiliza `ServiceModalityFields`, exige confirmação do profissional, nunca infere oferta; prévia nativa cobre a mudança, editor de registro verifica ID/revisão exatos pelo RPC de identidade. Preservar declaração se snapshot indisponível; releitura após alteração e bloqueio de reenvio em caso de divergência. Importações/edições sem o campo não apagam declarações.
- Gate dedicado `.github/workflows/eut-technician-admin-modalities-ephemeral.yml` instala H2B1 e baseline revisada em PostgreSQL 17 descartável, verifica execução sob papel autenticado, autorização negativa, versões antigas, entradas inválidas, omissão, limpeza, criação, idempotência, auditoria, restrições e projeção pública. Fixtures sintéticas; sem dados de produção. Implementação não significa instalação: registrar evidência de CI, preflight, migration, postflight e release antes de declarar concluída.
remote: upstream connect error or disconnect/reset before headers. reset reason: remote refused stream reset
fatal: unable to access 'https://github.com/hrq16000-a11y/encontreumtecnico.git/': The requested URL returned error: 503
fatal: could not fetch e21aaa872a111079fd4bf0bc21c5823b13556fee from promisor remote

#### Evidências H2B2B — instalação e publicação em 29/11/2026
- [PR #540](https://github.com/hrq16000-a11y/encontreumtecnico/pull/540) integrada em `709a6f67544f0d008c865992d80ab930007da105`; HEAD final `2342f182de447ee0cb12e398126331df01ac76d2` com **7/7 workflows SUCCESS**. [Gate PG17 de modalidades](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46229080659) (RPCs exatos com sessão/papel autenticado e claims sintéticos), [QA autenticada existente GoTrue/PostgREST](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46229080709) de regressão dos RPCs administrativos, [CI principal](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46229080692). Primeiro teste de UI detectou ausência do campo na prévia preparada; corrigido e revalidado. Não equivale a uso por conta real ou QA visual autenticada final.
- Migration `20261129052738 eut_admin_technician_modalities_h2b2b` instalada no Supabase dedicado. Preflight hashes correspondentes aos guardas; postflight hashes get `dcd2d7e30bf2c869df0af144de1989ab`, change `ed20f24195de2bed5ba0aca7b2e674f9`, save `54893b5e95290a888d58b1bcfd1c3806`; ACL/signature/search_path originais preservados, anon EXECUTE negado, authenticated EXECUTE sob guardas existentes; as duas RLS continuam ativas, nenhuma política de UPDATE para anon/public, escrita direta do registry negada. Agregados após release: zero registros com modalidades não nulas em ambos cadastros; nenhum preenchimento fictício ou gravação de perfil de QA em produção.
- Release isolada `f16fdf5bdde425b7bd1ccfc8e1346f8c5f755837` sobre READY `40000a3649c97e3c55ef46e7d5bde3a45d1c1fca` (LP4 R3). Dez arquivos runtime/teste. O manager e editor registry divergiam da main: transporte restrito preservou guardas de identidade exata, editor em dialog, foco, campos opcionais, motivo fixo e barra de ações; motivo fixo recebe complemento específico apenas quando modalidades mudam. Sem substituir o editor produtivo pelo da main. Diff remoto igual ao worktree revisado, preflight PASS, build Vercel READY. Deployment único `dpl_W1TLvUJRzrBoR31H2vkrE2kB56Mn`, alias oficial confirmado; rollback `dpl_6sso4GC5a61Arbp6K1RXGRq4HrvW`; rollback web não apaga modalidade persistida.
- Smoke oficial HTTP 200: /admin (sem autenticação; não prova edição real), /tecnicos (seletor + modalidades não informadas), /tecnicos?modalidade=remote&prioridade=nacional (estado vazio verdadeiro + limpar filtro, canonical /tecnicos), /lp2, /lp3, /lp4, /sitemaps/base.xml (LP2/LP3 presentes). Nenhuma mudança nas LPs, regras comerciais, contatos ou disponibilidade.
- Checklist funcional: **10/17 aprovados, 6 parciais, 1 pendente**, critério de modalidades avaliado pelo contrato e QA isolada de declarações persistidas + filtro estrito público. Nenhuma alegação de modalidade de pessoa real nem garantia de atendimento; QA visual/autenticada integral permanece H5. H2 concluída; próximas H3 (funil/contexto), H4 (persistência/CRM/segurança), H5 (QA responsiva e acessibilidade). Sem avanço automático.

### H3 — funil universal compacto e contexto da busca (29/11/2026)

- Aberto sobre as rotas públicas principais pelo mesmo `FreeSearchHelp` e `AssistanceFunnel`: modal desktop / sheet mobile com cabeçalho e ações compactas, scroll interno, foco no título após mudança de etapa e retorno ao gatilho. LP2, LP3 e LP4 conservam a apresentação anterior; não há novos formulários ou rotas.
- `src/lib/free-search-help.ts` captura filtros explícitos de /tecnicos (UF/cidade/bairro, slugs de especialidade/serviço e modalidade allowlisted) no momento da abertura; não carrega texto livre/query integral, nem substitui contexto explícito de CTA. `src/components/assistance-funnel.tsx` resolve slugs no catálogo ativo, exibe preferência de modalidade sem prometer oferta e mantém o filtro de modalidade no retorno à busca. A preferência de modalidade ainda não é persistida no CRM (H4).
- Reaproveita `useMunicipalities`, `eut_ibge_municipalities` e `MunicipalityPicker` para pré-validar correspondência exata UF/nome normalizado; exibe localidade resumida e corrigível, sem exigir outra escolha quando já reconhecida. Em ausência de confirmação, não grava município/bairro inventado. Localização aproximada continua uma sugestão; não aciona GPS. `assistance-draft.ts` discrimina intenções por filtros de origem e preserva rascunho de sessão/TTL existente.
- Preservados consentimento, etapa de envio, `contact_messages`, tratamento de erro, WhatsApp somente após confirmação de INSERT, proteção de contato privado e regras comerciais. Não executa SQL, não altera identidade, preços, pagamentos, LPs ou dados de produção. Persistência de origem/modalidade/UTM, contato prioritário de WhatsApp e CRM/admin são H4; homologação visual integral 390/768/1440 e acessibilidade são H5.
- Evidências: regressões adicionadas para captura de filtros allowlisted, precedência explícita, isolamento de rascunho, catálogo ativo, município confirmado/corrigível, foco de etapa e isolamento das LPs. Este bloco descreve a implementação proposta; aprovação CI e publicação exigem registro posterior.
- Integridade documental: restaurado o conteúdo integral a partir do blob GitHub `e21aaa872a111079fd4bf0bc21c5823b13556fee` (SHA verificado), anexando as evidências H2B2B de `4b41229274b857d0a898f6ee2422726e4b91e031` sem perdas.

#### Evidências H3 — integração, publicação e smoke público (29/11/2026)
- [PR #542](https://github.com/hrq16000-a11y/encontreumtecnico/pull/542) integrada em `dddf3e3c9914e43705e818bb1f009bcf4cd3f698`, HEAD `0ee53ca61de9ba83dc63db6d5424e46ac9dcef08`, **5/5 workflows SUCCESS**. [CI completo (testes e build)](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46230062319), [funil, build e TypeScript](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46230062328), [privacidade de contatos](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46230062266), [navegação/rascunho](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46230062297), [regressão sem debounce](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46230062271). Preflight e boundary WordPress PASS.
- Release incremental `bd849154e1a8b8424121aba1cf45833b66184772` sobre Production READY LP4 R4 `6a64a43c83753b274d06af0629b121bef27d2212`, sete arquivos runtime/testes com blobs idênticos à main homologada; único deployment **READY `dpl_GAxSym7ZNvVYitPCqZrQCTuQ86tk`** e aliases oficiais confirmados. Rollback preservado `dpl_GvHSViBSpc3gP5x9pyfd8En4J6iW`. Nenhuma alteração direta nos arquivos LP2/LP3/LP4, SQL, cobrança ou dados de produção.
- Smoke HTTP 200 /tecnicos com computadores/Curitiba-PR, /lp2, /lp3, /lp4, /sitemaps/base.xml; canonical próprio das três LPs e LP2/LP3 presentes no sitemap.
- Smoke interativo no domínio oficial: convite de zero resultados e CTA flutuante abriram o modal compacto; CTA flutuante reaproveitou Computadores e notebooks e Curitiba/PR, descrição exibida antes do serviço, etapa de resposta resumiu município IBGE 4106902, edição mostrou seletor oficial, retorno preservou descrição, Escape fechou e restaurou foco ao botão flutuante sem mudar os filtros. Texto sintético de navegação removido antes de fechar; nenhum pedido, contato privado ou WhatsApp efetivamente enviado.
- Lacunas observadas: convite automático disparado antes da carga do catálogo pode apresentar slug canônico em vez do rótulo amigável; foco ao expandir/recolher a subetapa de localidade retorna ao WebArea (foco entre etapas e ao fechar o CTA explícito funcionou). Corrigir em H5 antes de homologação integral. A preferência de modalidade não é enviada no lead; integração de origem/UTM/WhatsApp/CRM é H4. Não atribuir QA de viewport 390/768/1440 ou acessibilidade integral a este smoke desktop.
- H3 publicada, evidência do modal contextual e pré-preenchimento principal reforçada; **10/17 aprovados, 6 parciais e 1 pendente** permanecem como checklist formal conservador enquanto faltam variações de CTA, validação responsiva e CRM. Próximas micro-rodadas H4 (persistência, CRM, consentimento e segurança) e H5 (QA/ajustes finais). Sem avanço automático.

### H4A — CRM privado, protocolo e atribuição contextual (29/11/2026)

- Execução incremental sobre a atualização paralela #544 (triagem compacta, GPS voluntário como fallback, WhatsApp preferencial, UUID do rascunho, persistência em `contact_messages` e resposta no painel existente). A evidência e a proposta de e-mail opcional/planilha estão em `docs/qa/TRIAGEM_COMPACTA_WHATSAPP_CRM_2026-11-29.md`. Não duplicar intake ou registro em `service_requests`.
- `src/lib/assistance-attribution.ts` captura a origem pública e CTA na abertura do modal, apenas fonte e meio UTM de listas conhecidas e código curto de campanha iniciado por `eut-` (não é verificação de campanha, nem atribuição multi-touch). Ignora duplicatas de parâmetros, URL integral, fragmento, referrer bruto, click IDs, tokens e valores fora do contrato; se UTM já desapareceu após navegação, não inventa. O rascunho da mesma intenção mantém a atribuição original; nenhuma cookie ou rastreamento global novo.
- `assistance-funnel.tsx` resolve especialidade/serviço efetivamente selecionados no catálogo ativo; preferência de modalidade da busca é distinta de oferta/disponibilidade. `assistance-intent.ts` registra o contexto em linha dedicada de `contact_messages.message`, após consentimento explícito, mantendo o limite de 3000 caracteres do banco; `assistance-whatsapp.ts` exclui essa linha do handoff. Contexto privado não é enviado ao bridge de analytics. Essa linha compatível não constitui um schema analítico estruturado nem autoriza agregação de PII; mensagens legadas continuam legíveis.
- `assistance-draft.ts` preserva estado inconclusivo por protocolo no rascunho de 45 minutos; reabertura não libera reenvio, entrega falsa ou WhatsApp se a gravação anterior não foi confirmada. O UUID já existente continua chave de correlação. `admin-message-queue.tsx` mostra protocolo e permite busca por UUID inteiro por igualdade em `id` sob o RLS existente /admin/mensagens, sem heurística ou consulta pública. Não altera o RPC auditado de status nem equivale a entrega de mensagem.
- Testes direcionados usam fixtures exclusivamente sintéticas, inclusive sucesso/falha/duplicidade, atribuição privada, limites da mensagem, pesquisa exata no painel e ausência de novos metadados no WhatsApp. Sem gravar solicitação em produção nesta rodada. LPs sem mudança visual/edição de arquivos próprios.
- H4B permanece condicionada à autorização específica de migration/RLS e gates isolados para WhatsApp estruturado e e-mail opcional (schema atual exige e-mail NOT NULL); planilha CRM privada já preparada em frente paralela, mas integração servidor a servidor, credenciais de privilégio mínimo, outbox/idempotência e teste sem dados reais ainda não homologados. Não inventar e-mail, não criar novo banco, não afirmar sincronização com Google Sheets. H5 segue QA responsiva e acessibilidade.

#### Evidências H4A — integração, publicação e smoke (29/11/2026)
- [PR #547](https://github.com/hrq16000-a11y/encontreumtecnico/pull/547) integrada em `db73acfda8deac27d3eb3950a18e9c278fe0f025`; HEAD `b8f0425be1b0057f271bab060a5cc00930a5cf2c`, **6/6 workflows SUCCESS** incluindo [CI completo](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231457968), [gate administrativo](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231457995), [funil/build/TypeScript](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231457981), [privacidade](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231457998), [rascunho](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231457988) e [sem debounce](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231457996). Preflight e auditoria do boundary WordPress PASS.
- Release `636ce7ca8c5cfb40819f5b245d404e2476f7b72a` sobre Production READY LP4 R5 `54c85492ff8f80eec3c05a33c3501c4beb2606ca`; 15 arquivos de runtime/testes, 13 blobs iguais aos homologados, dois arquivos admin com diff contextual transportado sem trazer mudanças operacionais de outra frente (patch-id -U0 `1ff887cddfcc49d78841fe207491d71017670458` idêntico). Build **READY `dpl_GAtx6hf5Va1aCoysPY2SQQNA7bGM`**, aliases oficiais conferidos, rollback `dpl_FSRsq6Wt3BKvYY15keHqxM421ows`. Gates de main não equivalem a QA real autenticada da produção divergente.
- Smoke HTTP 200 /tecnicos, /admin/mensagens (noindex, não prova autenticação/consulta), /lp2, /lp3, /lp4 e /sitemaps/base.xml; canonical e presença LP2/LP3 no sitemap verificados. Nenhum lead real novo, SQL, contato externo, credencial ou sincronização de dados executados nesta micro-rodada.
- Critério de persistência e feedback verdadeiro homologado pelo contrato de inserção existente, evidência de registro real em leitura anterior na #544 e regressões isoladas da H4A (sucesso somente após INSERT, erro/duplicidade, reabertura e protocolo exato). **11/17 aprovados, 5 parciais, 1 pendente**. Não equivale a comprovação de sincronização Google Sheets, abandono/conversão global, gravação progressiva pré-revisão ou QA visual 390/768/1440. H4B (e-mail opcional e WhatsApp estruturado, integração CRM externa sujeita às guardas e autorização específica), seguida de H5; não avançar automaticamente.

### H4B — WhatsApp estruturado e e-mail opcional: integração e publicação confirmadas (29/11/2026)

- Reutilizada a implementação paralela [PR #548](https://github.com/hrq16000-a11y/encontreumtecnico/pull/548), merge main `1c6d1e2bf78ccccb7b4ca849fe14e6a5be4b5b6a`, e [release #549](https://github.com/hrq16000-a11y/encontreumtecnico/pull/549) sobre H4A READY. Ambos candidatos tiveram **9/9 workflows SUCCESS** verificados diretamente; [gate PostgreSQL descartável da main](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46231783999) e [gate PostgreSQL da release](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46233442574), CI completo, administração, privacidade, funil e navegação. PR redundante #551 encerrada sem merge, migration ou deploy; não duplicar a solução.
- Contrato real: `docs/sql/eut-contact-messages-whatsapp-proposal-20261129.sql` (blob `2545e980d62955cb8dbb56989559eb9cc950b822`), migration instalada `20261129062625 eut_contact_messages_whatsapp_optional_email_20261129`. Conferência independente somente leitura confirmou `public.contact_messages.email` e `whatsapp_e164` text nullable, checks validados `contact_messages_whatsapp_format_check`, `contact_messages_email_format_check`, `contact_messages_return_channel_check`; as políticas existentes Admin reads/Admin updates/Anyone sends e RLS ativa permanecem. Sem e-mail fictício, backfill ou novo intake; histórico preservado conforme evidência auditada #549. Snapshot privado intra-banco da #549 (não offsite), sem política pública por intenção; advisor de segurança mencionou RLS sem políticas no snapshot, não alteração da tabela ativa. Rever retenção do snapshot em etapa autorizada, sem apagá-lo automaticamente.
- Runtime reutilizado: `src/lib/assistance-intent.ts` (`normalizeAssistanceContact` e `savedAssistanceWhatsApp`), `src/components/assistance-funnel.tsx` (WhatsApp preferencial, e-mail alternativo recolhido, ao menos um canal válido, consentimento), `src/lib/assistance-whatsapp.ts` (handoff após INSERT confirmado, omite e-mail ausente), `src/components/admin-message-queue.tsx` e `admin-contacts-dashboard.tsx` (resposta por canal disponível, compatibilidade com nulo), `src/integrations/supabase/types.ts`. Linha histórica dedicada permanece, sem interpretar descrição como telefone. Validação de formato não prova titularidade, disponibilidade ou entrega. Sem alteração dos arquivos das LP2/LP3; o motor compartilhado recebeu a correção funcional, não redesenho.
- Vercel release `67f52a1d7780fe7cf3029b45bf24440f61b15059`, deployment `dpl_Eieo5T37NeUCwq2TTskMZ4ZaSDMu` READY e alias www.encontreumtecnico.com.br confirmados independentemente; rollback web `dpl_GAtx6hf5Va1aCoysPY2SQQNA7bGM`. A evidência de QA público da #549 registra a etapa de retorno com WhatsApp e revelação explícita do e-mail opcional sem submissão. Não restaurar NOT NULL ou excluir a coluna com pedidos sem e-mail. Não houve novo SQL, publicação, pedido real ou mensagem externa nesta verificação de reconciliação.
- Planilha Google privada preparada separadamente continua **não sincronizada**. Metadados disponíveis da Vercel não demonstraram credencial de Google Sheets no runtime (resultado parcialmente truncado); nenhum acesso/transferência de PII ou credencial criado. R3/H4C exige prova de autorização/credencial de menor privilégio, finalidade e retenção, projeção idempotente por UUID, RAW, registro de falhas/retentativas e QA sintético end-to-end; fonte primária continua Supabase. Não iniciar integração oportunista ou outro painel.
- Checklist conservador **11/17 aprovados, 5 parciais, 1 pendente** sem atribuir novo critério apenas pela melhoria de canais. H4B de contato concluída e publicada; pendências: Google Sheets (integração externa separada), QA integral H5 390/768/1440, acessibilidade, modalidade/cobertura e entradas de funil em cenários variados. Sem avanço automático à H5 nem transferência ao Google.

### H4C — Google Sheets privado: candidata em staging (29/11/2026)
- Planilha existente localizada (privada), abas Solicitações/Integração, cabeçalho de 24 colunas conferido sem ler solicitações. Sem criar planilha, alterar acesso ou copiar dados.
- Adaptador server-only desativado em `src/lib/assistance-sheets-adapter.server.ts`, regressões sintéticas em `src/lib/assistance-sheets-adapter.test.ts`. Projeção mínima A:D, F, S por UUID exato e situação administrativa, RAW, validação de destino/header, bloqueio de duplicidade/drift/capacidade, releitura e nenhuma repetição cega se resultado incerto. Sem PII de contato ou descrição e sem sobrescrita de colunas manuais. O protocolo é pseudônimo privado.
- Contrato detalhado e condições de ativação em [docs/integrations/EUT_GOOGLE_SHEETS_H4C.md](integrations/EUT_GOOGLE_SHEETS_H4C.md). Sem credencial comprovada, identidade de execução/lease durável ou QA externo; não conectar o token do usuário do Drive ao runtime. Não publicar automação ou afirmar sincronização. H4C parcial; checklist 11/17 aprovados, 5 parciais, 1 pendente permanece. H5 segue independente.

### H5A — regressão contextual e QA direcionada do funil (29/11/2026)

- Evidência direta no domínio oficial, `/contato`, Chromium desktop (1363 × 936 CSS px): CTA abriu diálogo com foco no botão fechar; descrição sintética de notebook/Wi-Fi; busca “Redes”, seleção por setas/Enter de “Redes e Wi-Fi”; etapa 3 focou seu título; região aproximada distinguiu IP de localidade confirmada; correção manual para Curitiba/PR por autocomplete e teclado; o botão de edição manteve foco ao expandir e recolher. Escape fechou e devolveu foco ao CTA; reabertura preservou município, serviço e descrição. Consentimento desmarcado, envio desabilitado, nenhum contato ou pedido submetido. O foco perdido relatado em H3 não se reproduziu neste cenário.
- Correção candidata: `src/routes/tecnicos.index.tsx` deixa o opener já existente (`contextualFreeHelp`, em `src/lib/free-search-help.ts`) transportar os slugs validados da URL, nunca um slug como rótulo humano; `src/components/assistance-funnel.tsx` aguarda catálogo ativo e serviço específico antes de sugerir, preserva escolha manual e permite resolver rascunho ainda sem serviço. Não adiciona taxonomia ou diagnóstico. Regressões em `src/components/assistance-funnel.test.tsx` cobrem chegada assíncrona e precedência da escolha manual.
- `scripts/eut-browser-smoke.cjs` estende a suíte Chromium pública existente com cenário exato 390/768/1440: geometria do sheet/modal, ausência de overflow horizontal, redução de movimento, foco e Tab reverso, seleção de serviço e município IBGE 4106902 por teclado, consentimento, Escape, retorno de foco e preservação de rascunho/URL; sem envio real. O workflow existente testa a produção vigente, não demonstra sozinho o comportamento da candidata; aprovação de código depende também das regressões e gates de build. Emulação não substitui teclado virtual/dispositivo físico nem auditoria completa por leitor de tela.
- Sem mudanças nas LP2/LP3/LP4, banco, contatos, CRM ou planilha. Checklist formal ainda **11/17 aprovados, 5 parciais, 1 pendente** até evidência dos três tamanhos e validação da candidata/publicação. Não afirmar 17/17 ou publicação antes dessas evidências.

#### Evidências finais H5A — integração, publicação e smoke pós-release (29/11/2026)

- [PR #558](https://github.com/hrq16000-a11y/encontreumtecnico/pull/558) integrada em `117f094391517375b92b4a56d9c50c6bbf1cc3aa`, HEAD validado `acd9f2ddae6e6c2bf83bff4af22950aaa5215cee`. **20/20 workflows SUCCESS**; [CI geral](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46267912800): 203 arquivos, 1100 testes aprovados e build. A primeira candidata falhou no TypeScript por opção `exact` não suportada pelo tipo ByRoleOptions; corrigido o matcher do teste para regex ancorada, sem relaxar gates. Preflight git-first e boundary WordPress PASS.
- Release isolada `a891f9a4d4ab98a5b90060ec1f431fd565ac050a` sobre Production READY R22 `c1be4a73ac7cebef25d71edf84ab4b3145cb128c` (quatro arquivos runtime/testes, blobs anteriores iguais à main base; árvore de transporte conferida). Único deployment **READY `dpl_4zwDHRNswfJ6PeiWsPsPBAjmo9Cx`**, aliases oficiais confirmados, rollback `dpl_CtJzXcHbjB7hEBHhcovcukjx6jYD`. H4C não entrou na release; Sheets permanece desativado.
- [Smoke Chromium 46267912982, tentativa 2 após publicação](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46267912982/attempts/2) SUCCESS (job 141363348808): viewport/largura do documento 390/390, 768/768, 1440/1440 px; sheet a 390px termina no limite inferior (900px), modal centrado a 768/1440, todos com reduced-motion e scrollBehavior auto. PASS teclado, IBGE, disclosure, consentimento, Escape, foco e rascunho em cada tamanho. Home, diretório e galeria LP2 sem overflow a 320/375/390/768; controles IBGE/bairro homologados pelo smoke existente. Não é teste em aparelho físico, teclado virtual nativo, contraste integral ou leitor de tela.
- QA interativa pós-release: consulta sintética de serviço não pertencente ao catálogo com categoria computadores e Curitiba/PR sem resultados abriu convite automático; exibiu “Computadores e notebooks”, nunca o slug inválido. Seleção pela busca do serviço **Manutenção de notebooks** (`manutencao-notebook`) apresentou zero cobertura local e alternativas separadas. CTA “Pedir ajuda para minha região” abriu o motor contextual com o serviço específico e Curitiba/PR; fechamento retornou o foco ao CTA e conservou o filtro. Não foram enviados pedidos, contatos privados, WhatsApp nem dados pessoais de teste.
- QA HTTP 200 e canonical preservado em /, /tecnicos, /contato, /lp2, /lp3, /lp4 e HTTP 200 /sitemaps/base.xml com LP2/LP3. LP3 permanece index/follow e canonical próprio; inclusão no sitemap não prova indexação efetiva. Nenhum arquivo próprio de LP, SQL, dependência, regra comercial ou integração externa alterado.
- Checklist acumulado **12/17 aprovados, 5 parciais, 0 pendentes sem evidência**: aprovada a QA responsiva exigida para o fluxo crítico do funil nos três tamanhos pela execução pós-release; não estender esta aprovação à acessibilidade integral ou a todas as variações de páginas/CTAs. H5B deve direcionar as lacunas de homologação (linguagem natural/ambiguidade e sinonímia, cobertura geográfica operacional, experiências mobile com teclado virtual, preenchimento automático por variações de origem e acessibilidade integral). É vedado inferir disponibilidade/cobertura real ou aprovação de todos os critérios por smoke sintético. Integrar evidências antes de encerrar o Pilar 1.

### H5B — busca direta por linguagem natural (29/11/2026)

- Candidata incremental: `src/lib/problem-triage-local.ts` expõe sinais e variantes de linguagem para descoberta direta, sem alterar o retorno da triagem legada; `src/lib/nearby-discovery.ts` reaproveita catálogo ativo, correspondência literal e sinais determinísticos. Frase em linguagem natural apresenta serviço específico apenas quando o vínculo ativo e a correspondência são inequívocos, além da categoria; ambiguidades mantêm categorias alternativas e descrição sem correspondência não vira pesquisa genérica. Os identificadores/nomes provêm exclusivamente do catálogo carregado; os sinônimos não constituem outro catálogo.
- `src/components/ui/searchable-choice.tsx` recebe ranking opcional, utilizado apenas em `src/routes/index.tsx` e `src/routes/tecnicos.index.tsx`. A digitação não muda os filtros confirmados nem cria consulta remota; confirmação por teclado/toque mantém o resolver, a URL e modalidades/município vigentes. Comboboxes de UF, cidades e LPs mantêm ranking padrão, LP2/LP3/LP4 sem edição própria, a triagem do assistente e o Gateway existente sem alteração. Nenhuma descrição nova enviada ao analytics, URL ou IA por esta busca.
- Regressões em `src/lib/nearby-discovery.test.ts` (notebook/laptop, impressora, câmeras, rede, recuperação de dados, ambiguidade, empate, serviços inativos, TV/celular sem correspondência, confirmação) e `src/components/ui/searchable-choice-discovery.test.tsx` (digitação preserva filtro, ArrowDown/Enter, ranking padrão). Sanidade executada localmente com Node 24 e fixtures sintéticas (11 frases PASS; resolver rejeita frase não confirmada). Vitest, build, CI e smoke pós-release devem ser conferidos à parte; nenhuma promessa de cobertura ou diagnóstico.
- O checklist formal parte de 12/17; a linguagem natural passa a candidata de homologação somente quando os gates e a navegação pública estiverem comprovados. Televisão, celular, infraestrutura/servidores e suporte remoto genérico não devem receber slugs inventados: depende do catálogo efetivamente ativo e da modalidade declarada. Cobertura operacional, teclado virtual/aparelho físico, pré-preenchimento nas entradas de origem e acessibilidade integral seguem lacunas.

#### Evidências finais H5B — integração, publicação e smoke (29/11/2026)

- [PR #563](https://github.com/hrq16000-a11y/encontreumtecnico/pull/563), candidata `0ccc0666d6bed18c3bad8de89b8b879e1bf01247`, integrada em main por squash `4b7818884afb3321b021f09c1cfc78b0f336bc8b`. 21/21 gates SUCCESS; [CI 46269634496](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46269634496), job 141367398074: 205 arquivos de teste, 1126 testes aprovados e build concluído; triagem determinística 46269634343, smoke Chromium pré-release 46269634526, preflight git-first e boundary WordPress PASS.
- Release incremental `3b3ee7fcd8d924945599bd74637915f233af9cd0` sobre Production READY LP4 R7 `0fb2a1b1b76e0aebf2faf960917353bfc830d964`: somente sete arquivos de código/testes da candidata, árvore de transporte `e81488c5841a4681c30fee6f268c7e41d3b04ef0`. Deployment READY `dpl_DdFhL4MD3HMjoSVqFWbtrZCXvrxE`, aliases oficiais .com.br e .com com/sem www confirmados; rollback `dpl_48NbBkXTm5YVBV4RZGBNMwUQzZc1`. Não transporta alterações administrativas paralelas (#561), SQL ou arquivos próprios de LP2/LP3/LP4.
- Smoke interativo no domínio oficial após publicação: Home “Meu notebook não liga” ofereceu “Manutenção de notebooks” e “Computadores e notebooks”; ArrowDown/Enter confirmou serviço, seleção manual de Curitiba/PR na lista oficial e “Encontrar agora” navegaram ao diretório com `especialidade=computadores&servico=manutencao-notebook&cidade=Curitiba&uf=PR`. Diretório “Minha internet cai constantemente” ofereceu “Redes e conectividade”, manteve filtros/URL anteriores antes da confirmação e após clique passou a `especialidade=redes` conservando Curitiba/PR. Frase ambígua “Minha impressora e meu roteador não funcionam” mostrou Redes, Impressoras e Configuração de roteadores, sem aplicar filtros; “Meu celular não carrega” mostrou “Nenhuma opção encontrada. Tente outro termo”, sem adivinhar categoria ou alterar filtros. Nova confirmação pelo teclado de notebook restaurou o filtro canônico. Resultados locais vazios foram exibidos honestamente, com alternativas de outras localidades separadas. Não houve submissão de solicitação, envio de WhatsApp ou teste com contato privado.
- Checklist acumulado **13/17 aprovados, 4 parciais**: pesquisa por linguagem natural homologada para as categorias/serviços efetivamente ativos, com fallback determinístico e confirmação explícita. Não é interpretação irrestrita de qualquer problema nem diagnóstico técnico. Permanecem parciais cobertura profissional operacional (não inferir disponibilidade), bottom sheet com teclado virtual nativo/aparelho físico, preenchimento automático em todas as entradas de origem e acessibilidade integral (incluindo leitor de tela/contraste). QA 390/768/1440 do fluxo crítico preserva evidência H5A, não representa nova validação em dispositivo físico de H5B. Próxima micro-rodada proposta H5C: harmonizar CTA/assistente contextual com especialidade/serviço verificáveis e município/UF confirmados, preservando motor/CRM e regras comerciais; não avançar sem nova rodada.

### H5C — handoff contextual da triagem (29/11/2026)

**Candidata incremental, não homologada até CI e smoke pós-release.** A Home `src/routes/index.tsx` passa o mesmo catálogo e a região atual (com fonte) para `src/components/problem-assistant.tsx`. O novo helper puro `src/lib/triage-handoff.ts` transforma a classificação já existente em categoria ativa e, quando inequívoco, serviço ativo com vínculo ao pai (ranking H5B), exibindo o nome do catálogo, nunca o slug como texto. O clique confirma a sugestão; o motor continua permitindo corrigir o serviço. Categorias inativas/ambíguas não fabricam serviço específico.
- Cidade/UF manual preexistente: reaproveitar, validar par na lista IBGE antes da busca; descrição com outra cidade não herda UF/bairro anteriores. Cidade explicitamente qualificada por /UF pode ser validada na mesma fonte. IP/GPS mantêm natureza sugerida; no funil direto, reutilizar o mecanismo regional existente, sem rotular IP como localidade confirmada. Cidade não validada não vai à URL; há fallback nacional explícito e edição no funil. Região livre extraída não vira bairro confirmado.
- `src/lib/triage-draft.ts` mantém o rascunho privado já existente (sessionStorage, TTL 30 minutos), com snapshot opcional dos filtros de diretório confirmados; `src/routes/tecnicos.index.tsx` recupera descrição apenas quando todos os filtros coincidem, para CTA de ajuda e convite vazio. Retomar o modo gerenciado e o escopo canônico de categoria sem perguntar novamente o problema. Nova busca direta da Home invalida apenas o handoff de diretório, preservando a semântica de consumo do rascunho pela área do cliente. Nenhuma descrição na query, analytics ou novo serviço externo. Rascunhos legados/LP3 não participam desse handoff.
- Testes: `src/lib/triage-handoff.test.ts` e extensão de `src/lib/triage-draft.test.ts`: serviço inequívoco, categoria inativa, conflito de município/UF, modalidade/localidade alteradas, IP, TTL, nova busca e compatibilidade com rascunho anterior. Assertivas sintéticas do helper e fluxo de armazenamento passaram com Node 24; executar suíte/CI e smoke reais antes de publicar. Sem mudança de schema, CRM, funil compartilhado, gateway, contatos, regras comerciais ou arquivos próprios LP2/LP3/LP4.
- Checklist parte de 13/17. Esta candidata fecha a lacuna de handoff da triagem Home/diretório; não presume preenchimento universal de todos os CTAs (páginas editoriais, suportes e perfis) nem teclado virtual, leitor de tela ou cobertura operacional.

#### Evidências finais H5C — release isolada e homologação (29/11/2026)

- PR [#570](https://github.com/hrq16000-a11y/encontreumtecnico/pull/570) candidata main, código corrigido `0c9281c64412ebb5c0bbceb19edacb7af485ebdb`; gates da merge-base com main bloquearam TypeScript por 68 erros exclusivamente em três arquivos da frente Admin A1.4 (#567), confirmados no job 141371972238. Não corrigir nem transportar frente administrativa nesta rodada. PR #570 permanece aberta para reconciliação futura quando main estiver apta.
- PR [#571](https://github.com/hrq16000-a11y/encontreumtecnico/pull/571) release isolada baseada no READY `cee584a61c20ab4283b04db1a122d84c14c2e586` (proteção de protocolos e LP4 R8), sete arquivos funcionais/testes com paridade de blobs. A primeira suíte isolada identificou 1 falha estática do contrato de sufixo das dependências do convite; corrigida a ordem sem retirar dependências ou afrouxar teste. SHA homologado `c694b660eccab55a9ee815efa7c1602eb24cff83`: **20/20 gates SUCCESS**, CI 46271499640 job 141373208613 (202 arquivos, 1141 testes verdes, build SUCCESS), triagem → cliente 46271499482, Chromium leitura pré-release 46271499579; preflight git-first e boundary WordPress PASS.
- Tentativa Vercel `dpl_9DarGXbibe5HfuMhHsyZ6f9UkiqV` cancelada ANTES do build pela proteção existente do prefixo de release; sem alterar o ignore command ou configuração. Commit marcador `6f33fc532d8dca0fae26c1725e59b8315a92ed63` com árvore idêntica (diff vazio) ao SHA homologado, árvore `0a8b579a1d6078769a6641bb2a367f58323390a2`. Um build efetivo e deployment Production READY `dpl_ArL6Lfzh5VyWbBVWGtCrD93SmxD5`, quatro aliases oficiais com/sem www .com.br e .com confirmados. Rollback READY `dpl_7usiUptFd8rAe2Mk4C26xhGUFMyS`. Nenhuma LP, SQL, CRM ou configuração comercial alterada; código em branch de release já publicado, main ainda não reconciliada.
- Smoke público depois da release: selecionado Curitiba/PR manualmente (IBGE), “Meu notebook não liga desde ontem” sugeriu Manutenção de notebooks; “Solicitar ajuda com este problema” abriu modal na própria Home, etapa 2/3 com descrição, serviço e cidade preenchidos; avanço à etapa 3/3 exibiu Curitiba/PR como localidade informada, com correção disponível e WhatsApp preferencial/e-mail opcional. Segunda frase sintética “Meu notebook não liga após uma queda” → confirmar “Buscar técnicos com esses filtros” → diretório com `especialidade=computadores&servico=manutencao-notebook&cidade=Curitiba&uf=PR`, sem descrição na URL; zero perfis locais e alternativas separadas → “Pedir ajuda para minha região” abriu o próprio modal com descrição, serviço e região corretos após catálogo carregar. Em uma interação imediatamente após fechar o primeiro modal, um clique resultou em navegação para perfil; retorno e repetição por teclado passaram; retestar ponteiro/estabilidade na rodada de acessibilidade. Não houve nome, contato, consentimento, submit, criação de lead, clique WhatsApp, GPS ou teste de gravação.
- **13/17 aprovados, 4 parciais**, com progresso substancial no preenchimento automático: comprovados Home/triagem/diretório, não universal ainda. Próxima H5D: expandir contexto confiável de CTAs nas páginas públicas (especialidades, municípios, problemas, guias, perfil e suporte/barra) e verificar ausência de perguntas repetidas, com escopo isolado. Cobertura operacional, teclado virtual nativo e acessibilidade integral permanecem parciais. Não declarar 14/17 até comprovar o preenchimento nas entradas aplicáveis.

#### H5D — contexto dos CTAs públicos (29/11/2026)

- Implementação candidata em `src/lib/public-help-context.ts`: resolução única da abertura a partir do último match bem-sucedido da rota atual, com correspondência exata do caminho e campos permitidos. Cidade/UF do diretório editorial de municípios a partir do loader do grafo (ainda sujeita à confirmação IBGE no funil); categoria canônica de `/categorias/$categoria` e `/servicos/$categoria`; identificação do perfil público elegível em `/tecnicos/$tecnicoId` e categoria somente quando única. Cidade-base do técnico jamais é presumida como localidade do cliente. Nenhuma sugestão inventada de bairro, modalidade, problema, urgência, cobertura ou diagnóstico.
- `src/components/free-search-help.tsx`: o mesmo resolvedor atende evento global, CTA flutuante e barra mobile existente; preserva wrapper do funil, prioridade do CTA explícito, campos editáveis, atribuição sanitizada, LPs e rascunhos por intenção. Na busca `/tecnicos`, ajuda genérica recupera descrição somente do handoff privado H5C com snapshot integral dos filtros coincidente (não de query livre, perfil ou rota anterior); ignora duplicatas. Modalidade preferida não comprova oferta. Não altera fluxo direto comercial, API/CRM ou protocolo de persistência.
- `src/components/public-seo-discovery.tsx`: “Pedir ajuda” de cidade/categoria abre o funil gerenciado sobre a página atual, com foco no CTA e href /contato para SSR/sem JS ou abertura deliberada em outra aba. Os CTAs editoriais dos guias já enviam serviço e guideSlug; mantidos sem invalidar seus rascunhos. Guias individuais históricos já redirecionam 301 para a categoria enriquecida que reúne os conteúdos de problema, equipamento e orientações de orçamento; não existem rotas independentes de problema/equipamento/preços neste recorte, não as inventar. Contato explícito, privacidade e ajuda de erro preservados; não forçar categoria ou localidade para atendimento geral, nem converter links legais/contato comercial em pedidos técnicos.
- Testes específicos em `src/lib/public-help-context.test.ts`, `src/components/free-search-help.test.tsx` e `src/components/public-seo-discovery.test.tsx`: 28/28 locais (runner de dependências disponível; lock não idêntico, CI da release é decisiva), incluindo match pendente/errado, conflito de escolha, cidade-base, perfil histórico, campos privados, parâmetros duplicados, LPs, handoff privado, CTA com fallback e troca de rota. Nenhuma dependência instalada, dados gravados ou código próprio LP modificado. Testes de CI e smoke público pendentes nesta candidata.

- Primeira CI `135b1ebd36da4e7d535eca5afeb770dc3ef1aadb` bloqueada pelo TypeScript estrito (index signatures e índice opcional), build passou; corrigidos acessos e fallback sem mudar comportamento. TypeScript local integral sem erros e 28/28 testes focados novamente. Aguardar gates na revisão corrigida.

#### Evidências finais H5D — release validada e produção (29/11/2026)

- PR [#574](https://github.com/hrq16000-a11y/encontreumtecnico/pull/574), release isolada `release/eut-h5d-public-context-20261129`. SHA corrigido e homologado `927c170c95fdcf9abf0cff8a50254f06e54411e3`, árvore `9f44e577b202162c79f5e5dcafab88383554e173`, somente seis arquivos de código/teste e este contrato sobre o READY H5C `6f33fc532d8dca0fae26c1725e59b8315a92ed63`. **5/5 workflows aplicáveis SUCCESS**: CI 46273600376 (203 arquivos, 1.149 testes, build, job 141379797371); funil 46273600411; proteção de contato 46273600364; grafo SEO/sitemap 46273600369; cutover SEO 46273600373. TypeScript estrito aprovado após a correção. Deployment Vercel `dpl_7uVfc5VeFSHTAch7X9xNRE9Lm6cX` Production READY, quatro aliases oficiais .com.br/.com com e sem www. Rollback anterior READY `dpl_ArL6Lfzh5VyWbBVWGtCrD93SmxD5`.
- Smoke público pós-publicação em navegador: `/cidades/pr/curitiba` → “Pedir ajuda” abre etapa 2/3 na mesma URL, Curitiba/PR sugerida e foco retornou ao link após fechar; perfil público → “Preciso de ajuda” → escolha gestão assistida → profissional selecionado exibido, sem copiar cidade-base como local do cliente ou expor contato; `/servicos/computadores` → ajuda flutuante → gestão → Computadores e notebooks pré-preenchido; `/categorias/computadores` → “Pedir ajuda” → etapa 2/3 com categoria correta, URL preservada; Home → descrição sintética (notebook não liga após atualização) → confirmação da sugestão de manutenção de notebooks → filtros do diretório (sem descrição na query) → botão flutuante → modal etapa 2/3 com descrição, serviço e município preenchidos. Testado também retorno de foco na cidade. Nenhum nome/telefone/e-mail, consentimento, criação de lead, GPS ou abertura/envio WhatsApp. Região aproximada particular da sessão não registrada aqui.
- **14/17 aprovados, 3 parciais**: preenchimento contextual nas entradas públicas aplicáveis homologado em desktop e testes de eventos compartilhados, incluindo barra mobile que usa o mesmo evento. Ainda não homologada interação nativa do teclado virtual nem acessibilidade integral mobile; cobertura operacional é a próxima H5E. As URLs editoriais unificadas existentes contêm problemas, equipamentos e orientações de orçamento; não foram criadas páginas artificiais. Links deliberados da área privada do cliente e páginas legais mantêm seus fluxos próprios. Não confundir preferência pelo técnico com garantia de atendimento. H5F = sheet/teclado virtual; H5G = acessibilidade integral/homologação final, incluindo 390/768/1440.
- Main permanece divergente; não mergear historicamente releases para main nem transportar a frente administrativa A1.4/A1.5 nesta rodada. PR #570 ainda aberta (H5C); #574 preserva a sucessão exata da publicação real. Código e evidências sincronizados no GitHub, documentação permanente atualizada em main; reconciliação de código com main continua condicionada à correção dos erros administrativos e aos gates. Sem alteração de arquivos próprios LP2/LP3/LP4, catálogo/CRM/SQL, pagamentos, configurações de build ou consumo Lovable.


### H5E — Cobertura geográfica operacional (29/11/2026)

- Base de produção READY `106bcbffe38c0a18d6d72a44e8d29f56bfe28368` (Home oficial). Escopo: diretório público e classificação geográfica; LP2/LP3/LP4 e Home não são editadas. Reutiliza `eut_ibge_municipalities` (id, nome, UF, latitude, longitude), `technicians.coverage_city_ids`, `service_radius_km`, modalidades declaradas e RPCs públicas existentes de elegibilidade/importados. Nenhuma tabela, migração, dependência, escrita de dados ou consulta de endereço/GPS.
- `src/lib/operational-coverage.ts`: resolve município IBGE inequívoco e produz evidência vinculada a UF/cidade/bairro atuais. Cidade-base, bairro declarado no próprio município, ID de município atendido, cobertura estadual para município válido e localização de referência são conceitos separados. Uma referência sem coordenadas válidas ou cidade ambígua não confirma distância nem cobertura. Raio declarado compatível com distância aproximada entre centros municipais (Haversine), e municípios até 50 km, são **alternativas**, não garantia de cobertura, preço, disponibilidade, rota ou distância até o cliente. A busca estrita não amplia silenciosamente; o modo regional ordena antes da paginação. A busca remota exige modalidade explícita, sem deduzir que híbrido resolve remotamente.
- `src/lib/technicians.functions.ts`: resolução oficial no servidor, consultas em lotes somente das cidades-base necessárias, evidência pública derivada sem contatos ou GPS, ranking antes da paginação de elegíveis. Fallback de coordenadas ausentes mantém município/cobertura declarados; ausência de município inequívoco impede rótulo de cobertura confirmada. `src/lib/technician-local-ranking.ts`: prioridade explícita e separação das alternativas, preserva critérios comerciais e comportamento das chamadas antigas sem flag operacional. `src/routes/tecnicos.index.tsx`: grupos independentes de raio, proximidade e remoto, avisos honestos e CTA explícito para consultar suporte remoto. Sem ampliação automática nem liberação de contato.
- Evidência local: TypeScript estrito sem erro (árvore de trabalho com dependências disponíveis, CI da release é decisiva); 41/41 testes focados em sete arquivos, incluindo `operational-coverage.test.ts`, `technician-city-coverage-search.test.ts`, `technician-proximity-ranking.test.ts`; casos sintéticos de cobertura inter-UF, município inválido/ambíguo, coordenadas inválidas, raio e proximidade, ordenação, modalidade, proteção dos contatos. Homologação CI e smoke de produção pendentes; não registrar como concluído antes dos gates.

#### Evidências finais H5E — release validada em produção (29/11/2026)

- [PR #578](https://github.com/hrq16000-a11y/encontreumtecnico/pull/578), branch `release/eut-h5e-coverage-20261129`; SHA final `40a481fe155361e78e234ff582801867536b45fe`, árvore `ef4dd397bbf9ca976d2a3bd80beb251893534c3a`. Primeira candidata `2c3bb7ddfc9b25a0524d364dc3cb64ced85890c7` passou nos testes/build/TypeScript regionais, mas o guard textual exigia o nome `locationLevel`; restaurado o nome sem mudar a semântica e reexecutados todos os checks, sem flexibilizar verificadores. Comparação com a Home oficial READY contém exatamente sete arquivos de código/teste e este contrato.
- **18/18 workflows SUCCESS** no SHA final: EUT legal pages and transparency (46276908143); EUT triage to client request (46276908011); EUT public technician search card visual privacy gate (46276907997); EUT technician online presence gate (46276908101); EUT historical smooth motion / safe modern UX (46276908034); EUT activation and cutover gate (46276908043); Dynamic technician catalog gate (46276908074); EUT specific services and location filters (46276908081); EUT technician referral missions (46276908057); EUT regional IP hint, privacy and smooth arrival (46276908141); EUT standalone onboarding and live cutover smoke (46276908097); EUT ads R4 public delivery safety gate (46276908035); EUT SEO cutover gate (46276908005); EUT declared-region ranking (46276908272); EUT free assisted search + truthful trust gate (46276908163); EUT public profile contact protection (46276908115); CI (46276908018); EUT Chromium live navigation smoke (read only) (46276908196). CI: 206 arquivos / 1.160 testes, build aprovado; TypeScript estrito aprovado nos gates; Chromium somente leitura confirmou navegação e QA assistido em 390/768/1440 (emulação, não teclado virtual nativo).
- Deployment Vercel `dpl_9kVSF8M6od6Snrw75hKatea3HxQD` Production READY, SHA conferido no domínio www.encontreumtecnico.com.br após publicação, quatro aliases oficiais .com.br/.com com e sem www. Rollback READY anterior: `dpl_2jT7A9aWMND5i1rp8ntmaFyxMbUW` (Home oficial).
- Smoke público: Curitiba/PR → busca regional mostrou 1 perfil cidade-base declarado e 99 alternativas em seções separadas na primeira página; filtro remoto retornou ausência real, sem deduzir modalidade desconhecida; seletor de todas as modalidades restaurou a busca. Alterar localização → autocomplete IBGE Pinhais/PR → 0 locais, 100 alternativas na primeira página → grupo "Ver profissionais com cidade-base próxima" apresentou perfil de Curitiba e aviso "Municípios até 50 km entre centros de referência do IBGE. A proximidade não confirma cobertura, deslocamento, preço ou disponibilidade". CTA "Consultar suporte remoto declarado" preservou Pinhais, UF e filtros, URL modalidade=remote, sem fabricar resultado; estado vazio verdadeiro e ajuda disponíveis. Sem submissão, GPS, PII, contato privado ou WhatsApp. Não foi observado perfil real com raio preenchido nem suporte remoto nessa amostra; ramificações com dados positivos validadas pelas fixtures determinísticas das duas origens. Botão secundário "Ver todas as modalidades" não foi conclusivo no primeiro clique durante interação de navegador; seletor confirmou a restauração. Histórico do diretório usa replace, comportamento existente.
- **15/17 critérios homologados**, cobertura operacional aprovada com ressalvas de amostra (raio/remote testados por fixtures e proximidade/ausência remota verificados reais). Pendências de H5F: bottom sheet/teclado virtual e viewport nativos; H5G: acessibilidade integral e reduced-motion, consolidação final. Sem alteração da Home, LPs, CRM, catálogo, SQL, regras comerciais, dependências ou Lovable. Main permanece divergente; documentação permanente aqui, código preservado no PR release sobre base real em produção, reconciliação com main condicionada à estabilização da frente administrativa e gates.


### H5F — Sheet mobile e viewport do teclado (29/11/2026)

- Base real READY `afa49348d8531dbf8b001bcbda1305754deb8c64`, posterior à H5E e já com a localidade unificada automática. Preservar o fluxo, as etapas, os contratos de dados e a precedência da localização de `docs/CONTRATO_UNIVERSAL_LOCALIZACAO_AUTOMATICA.md`; LP2/LP3/LP4 não recebem a nova classe nem listener. Nenhuma edição das páginas das LPs ou da Home, sem dependência de runtime nova, SQL, novos formulários ou envio de solicitação.
- `src/hooks/use-assistance-viewport.ts` observa `VisualViewport.resize/scroll`, resize e foco/input somente durante abertura do diálogo oficial. Usa dimensões/offsets locais, com atualização em rAF, limite conservador de redução de 96px com campo editável e retenção até o viewport se recuperar; não coleta informações pessoais ou coordenadas. Zoom de acessibilidade não é bloqueado. Desktop repouso conserva modal central, mobile usa área visível; fallback de viewport reduzido em CSS. Remoção de listeners/estilos no fechamento.
- `src/components/free-search-help.tsx` usa o mesmo wizard, sem remount por teclado, foco inicial e retorno com preventScroll. `src/components/assistance-funnel.tsx` marca os rodapés de ação existentes. `src/styles.css` escopo exclusivo `.eut-assistance-viewport`: safe-area, campo 16px em mobile/toque, limite da área útil, cabeçalho compacto e opções/ações no fluxo quando teclado/altura limitada, scroll interno sem mover a página. Não modificar o conteúdo ou as regras do funil.
- Evidência local: 4/4 testes focados de geometria, offset, rolagem interna, tablet/desktop, zoom, abertura/fechamento e restauração; TypeScript estrito do hook/teste passou. `src/components/free-search-help.test.tsx` confirma a exclusão LP e wizard único. Gate `.github/workflows/eut-assistance-viewport.yml` e `scripts/eut-assistance-viewport-smoke.cjs` renderizam o hook e CSS reais em Chromium isolado (390/768/1440, teclado simulado por VisualViewport, sem acesso a backend). CI e publicação ainda pendentes. Simulação de geometria é distinta de teclado nativo em aparelho físico; não registrar atestação iOS/Android não realizada.

- Primeira candidata `e5e3f881bc9f55d45db9e1939ab7b1b895e39d58`: 9/9 gates e 1.170 testes. Antes do deploy apareceu READY posterior `5ab8db6b4f96a136f1b363da342b1f970588ae80` (guias/Schema, somente `src/routes/guias.index.tsx` e `src/lib/guide-hub-schema.test.tsx`, sem sobreposição com H5F); transportada por merge normal, sem forçar ref, mantendo as duas melhorias e revalidando o SHA final.

#### Evidências finais H5F — publicada (29/11/2026)

- PR [#584](https://github.com/hrq16000-a11y/encontreumtecnico/pull/584), SHA final `437b17bd0cc977b4ecdb102a7e735599cea630d1` (merge normal sobre READY de guias `5ab8db6b4f96a136f1b363da342b1f970588ae80`); árvore `7bd0934eef255410c9e7dbf9ddf98070b8abcde3`, exatamente nove arquivos de diff sobre o READY. Não sobrescreveu guia/Schema nem localidade automática. Sem força de ref. Retarget disparou duas séries de checks; as canceladas foram supersedidas pela série mais recente do mesmo SHA.
- **9/9 workflows aplicáveis SUCCESS** no SHA final: CI (46290057634); EUT paid-contact privacy gate (46290057509); EUT navigation shell and unsent draft regression (46290057572); EUT no-debounce draft navigation regression (46290057528); EUT historical smooth motion / safe modern UX (46290057573); EUT free assisted search + truthful trust gate (46290057507); EUT regional IP hint, privacy and smooth arrival (46290057453); EUT assistance viewport and virtual keyboard (46290057539); EUT contact messages WhatsApp ephemeral PostgreSQL gate (46290057486). CI 141431398811: 209 arquivos, 1.172 testes, build; gates de privacidade, navegação e rascunho também aprovados. Gate dedicado Chromium job 141431395092: PASS 390 / 768 / 1440; teclado simulado com viewport 360px e offsetTop 25px em 390 e 768: diálogo 25–385px, campo 250,6875–294,6875px no scroll 82–384px, primeira opção até 375,6875px, ações e opções em fluxo (static), fonte 16px, sem overflow horizontal. WhatsApp de fixture e CTA alcançáveis; rascunho preservado após restauração; modal central 1440 e 768 em repouso. Fixture isolada usa hook/CSS reais, não executa backend, nem representa teclado nativo de aparelho físico.
- Vercel Production READY `dpl_Co7n6ircXQeQgVkcZeThFuwjXETa`, SHA final verificado em www.encontreumtecnico.com.br, quatro aliases oficiais .com/.com.br com/sem www; rollback READY `dpl_7cRpczvYKnd1NfkxpqRmnscy6ouh` (guias). Uma única publicação H5F.
- Smoke público Chromium desktop em /contato: CTA Pedir ajuda ao portal abriu etapa 2/3 na mesma URL, classe eut-assistance-viewport presente, diálogo 611,27px/viewport 936px, scroll interno auto, body bloqueado. Descrição sintética e autocomplete Redes e Wi-Fi por ArrowDown + Enter avançaram à etapa 3; localização reaproveitada, WhatsApp preferencial, consentimento desmarcado, solicitação desabilitada; nenhum contato/GPS/gravação real/WhatsApp. Fechar removeu diálogo, restaurou overflow e foco no CTA original. Nenhuma alteração própria às LPs nem Home.
- **16/17 critérios com validação técnica (94%)**: bottom sheet/teclado homologados por teste geométrico e Chromium emulado, ressalva explícita: confirmação adicional com teclado nativo em iOS/Android físico não disponível nesta sessão; não declarar como efetuada. H5G é a última micro-rodada para acessibilidade integral, reduced-motion e consolidação do checklist, incluindo eventual revalidação do botão secundário da H5E. Código release no GitHub e produção; main continua divergente, somente documentação sincronizada nesta rodada. Sem SQL, migrações, novas dependências de runtime, alteração comercial ou Lovable.

### H5G — Acessibilidade e reduced-motion (29/11/2026)

- Base real READY `437b17bd0cc977b4ecdb102a7e735599cea630d1` (H5F). Sem novo catálogo, dados, CRM, rotas, dependência, edição das páginas LP2/LP3/LP4 ou mudança de design da Home. O funil histórico continua fora do escopo de isolamento e viewport oficiais.
- `src/lib/assistance-dialog-accessibility.ts`: isolamento nativo `inert` apenas nas ramificações vizinhas, preservação de isolamento preexistente, observação de inserções durante o diálogo e limpeza. Ordem de Tab inclui sumários nativos e exclui controles desabilitados/ocultos e detalhes fechados; restauração ao acionador ou landmark principal quando indisponível. `src/components/free-search-help.tsx`: mantém o foco dentro do modal, respeita Escape consumido por controle interno/composição, fecha e restaura a navegação.
- `src/routes/tecnicos.index.tsx`: zero resultados nunca mais abre o diálogo por timer. Mantém CTA explícito «Pedir ajuda grátis», alternativas, paginação e eventos existentes; ao remover modalidade pelo CTA secundário, foco volta ao resultado. Contagem anunciada atomicamente. `src/components/problem-assistant.tsx`: estado e sugestão anunciados por região viva, sem expor descrição pessoal para analytics.
- `src/styles.css`: movimento reduzido e foco visível nos escopos oficiais do diretório e diálogo, sem remover transformações de layout nem alterar estilos das LPs congeladas.
- Testes específicos `src/lib/assistance-dialog-accessibility.test.ts`, `src/components/free-search-help.test.tsx`, `src/lib/technician-search-compact-ui.test.ts`: 28/28 aprovados localmente com dependências disponíveis. Gate `.github/workflows/eut-free-assisted-search.yml` exige ajuda explícita sem convite intrusivo; `scripts/eut-assistance-viewport-smoke.cjs` verifica inert, preferência de movimento, foco e viewport com Chromium em 390/768/1440. CI e publicação pendentes. Não confundir testes automatizados com certificação WCAG, leitor de tela físico ou teclado nativo de iOS/Android.

- Durante a rodada, a produção recebeu `09e74c3b5974eb10733fb37d9ba7e4a5dda33597` (localidade única cidade/CEP, bairro validado). O delta de H5G foi integrado sobre esse READY; os únicos arquivos sobrepostos eram o diretório e seu teste, preservando o callback de bairro e a respectiva expectativa. Nenhuma reversão do CEP, regras ou Home.

#### Evidências finais H5G — publicada (29/11/2026)

- PR [#586](https://github.com/hrq16000-a11y/encontreumtecnico/pull/586), SHA final `ce86cf462ee5a3bff69336c58235069d5cd91179` sobre READY `09e74c3b5974eb10733fb37d9ba7e4a5dda33597`, merge normal preservando CEP/bairro. Onze arquivos no delta H5G; sem LPs, Home, banco, dependência adicional, alteração comercial ou Lovable.
- **20/20 workflows SUCCESS** no SHA final: EUT regional IP hint, privacy and smooth arrival (46291380131); EUT free assisted search + truthful trust gate (46291380132); EUT technician online presence gate (46291380125); EUT historical smooth motion / safe modern UX (46291380010); EUT assistance viewport and virtual keyboard (46291380091); EUT navigation shell and unsent draft regression (46291380081); EUT specific services and location filters (46291380159); EUT ads R4 public delivery safety gate (46291380006); Dynamic technician catalog gate (46291379976); EUT activation and cutover gate (46291380066); EUT no-debounce draft navigation regression (46291380018); EUT legal pages and transparency (46291379998); EUT SEO cutover gate (46291380089); EUT public technician search card visual privacy gate (46291380103); EUT paid-contact privacy gate (46291380157); EUT triage to client request (46291379987); EUT standalone onboarding and live cutover smoke (46291380161); EUT declared-region ranking (46291380014); EUT Chromium live navigation smoke (read only) (46291380171); CI (46291379992). CI job 141435598781: 212 arquivos / 1.182 testes aprovados, build aprovado; suite adicional 8 arquivos / 70 testes. Gate Chromium job 141435526862: PASS viewport + inert + focus + reduced-motion em 390, 768 e 1440 px, CSS e helper reais, simulação geométrica de teclado em 390/768. 
- Vercel Production READY `dpl_H2ZKBWy2YxBVWbvWN2g2oyNLRKkF`, SHA acima e aliases oficiais `www.encontreumtecnico.com.br`, `encontreumtecnico.com.br`, `www.encontreumtecnico.com`, `encontreumtecnico.com`. Rollback READY `dpl_2nGrn6m3r6BmqBVkmW7LJ6jUnyxp` (CEP/bairro). Uma única publicação desta rodada.
- Smoke público desktop pós-release em diretório Pinhais/PR, modalidade remote: zero resultados, modal não aberto espontaneamente, botão «Pedir ajuda grátis» abre o motor contextual na mesma URL; 6 ramos inert, main inerte, body bloqueado, foco inicial em Fechar atendimento. Shift+Tab vai ao último CTA, Tab retorna a Fechar; Escape fecha, remove os 6 atributos inert, restaura overflow, foco ao CTA original e filtros. O CTA «Ver todas as modalidades» funciona no primeiro clique, remove apenas modalidade, mantém município/UF/prioridade, anuncia 0 locais e 100 alternativas nesta página, retoma foco em H2 de resultados, sem abrir diálogo. Nenhuma solicitação real, PII, GPS, contato privado ou WhatsApp enviado.
- Decisão permanente: o CTA explícito substitui o convite automático de zero resultados documentado nas rodadas H3/H5A/H5C; preservar ajuda contextual, demanda legítima, fallback e navegação, sem timer intrusivo. Não interpretar redução de movimento como desativação de layout, nem homologação automatizada como certificação de acessibilidade integral.

#### Checklist obrigatório de aceite acumulado — 17/17 com evidência técnica (100%)

| Critério | Resultado técnico / evidência acumulada |
|---|---|
| Pesquisa por linguagem natural | Aprovado — H5B, taxonomia e fallback determinístico. |
| Autocomplete acessível | Aprovado — H5B/H5D/H5G, teclado e seleção contextual. |
| Taxonomia canônica | Aprovado — contrato canônico, sem catálogo paralelo. |
| Ordenação anterior à paginação | Aprovado — H5E e ranking regional. |
| Municípios IBGE | Aprovado — H5E e localidade unificada. |
| Cobertura profissional real | Aprovado — H5E, dados declarados e fixtures positivas; sem inferir cobertura. |
| Distinção cidade-base/cidade atendida | Aprovado — H5E, grupos de cobertura/proximidade. |
| Modalidades efetivamente oferecidas | Aprovado — H2, persistência, filtro estrito e H5E. |
| Modal contextual desktop | Aprovado — H3/H5A/H5D/H5G, smoke público. |
| Bottom sheet mobile | Aprovado tecnicamente — H5F, Chromium e VisualViewport emulado; teclado real físico não observado. |
| Preenchimento automático | Aprovado — H5C/H5D, contexto e prevenção de perguntas repetidas. |
| Persistência e feedback verdadeiro | Aprovado — H4, gates isolados e distinção de solicitação/WhatsApp. |
| Proteção dos contatos privados | Aprovado — gates e contrato comercial. |
| Preservação das regras comerciais | Aprovado — negociação direta, sem leilão ou exposição de contatos. |
| SSR, canonical e sitemap | Aprovado — SEO cutover e release acumulada. |
| QA 390/768/1440 | Aprovado — H5A/H5F/H5G para fluxos críticos. |
| Acessibilidade e reduced-motion | Aprovado tecnicamente — H5G, foco, inert, teclado, live region e CSS; sem certificação WCAG ou teste manual de leitor de tela físico. |

**Pilar 1: encerradas as micro-rodadas planejadas de implementação e homologação técnica.** Evidência limita-se a escopos executados; não significa validação exaustiva de todas as páginas, certificação WCAG, testes manuais NVDA/VoiceOver/TalkBack ou teclado nativo em aparelho físico. Estes são QA complementar recomendada antes de alegações de acessibilidade integral. A reconciliação do código release com main permanece separada e condicionada à frente administrativa; esta documentação registra o estado produtivo sem promover main divergente. Integrações externas não habilitadas (ex.: Google Sheets) continuam seu backlog autorizado separado; nenhum novo envio ou gravação produtiva.


### Adendo permanente — identidade, equidade e indicação (29/11/2026)

Aplicar o [CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md](CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md): assistência técnica multissetorial, busca por necessidade sem jargão, nenhuma diferenciação por origem, completude real como critério entre compatíveis, contato direto, cobrança somente do cliente conforme regras vigentes e incentivo voluntário de indicação com 3 cadastros confirmados = 7 dias de destaque regional, indicado = 24 horas. O contrato identifica a regra anterior (2 indicações sem janela), o desempate de pioneiro e lacunas reais; não declara nova recompensa, ranking ou avaliação implementados. Variantes públicas de indicação não podem afetar canonical/SEO e dados privados. A LP3 permanece congelada.


### Adendo permanente — Assistente inteligente de atendimento, Home oficial e conversão direta (30/11/2026)

**Diretriz do proprietário:** a experiência de descrição natural da Home oficial `/` deixa de ter a classificação como objetivo principal. Fluxo canônico: **descrição natural → interpretação contextual → dossiê orientativo → triagem preenchida → registro privado canônico → WhatsApp preparado para envio voluntário**. Este adendo substitui a etapa intermediária de sugestão/confirmação de categoria dos diagramas históricos acima (sem eliminar a busca direta por especialidade como alternativa). Não reconstruir a triagem, não criar novo CRM, catálogo, sincronizador ou painel; manter LP2/LP3/LP4 congeladas.

- Composer autoral, não reprodução de identidade de terceiros: título por necessidade, textarea expansível com rascunho preservado, exemplos clicáveis e editáveis, foco evidente, CTA integrado **Preparar atendimento**, feedback que corresponda a processamento real, reduced-motion e navegação acessível em 390/768/1440. Sem chamada IA por tecla ou atraso artificial. Anexos/foto/voz são opcionais e somente oferecidos com infraestrutura privada efetivamente funcional e autorização adequada; nunca botões decorativos nem condição para converter.
- Reutilizar classificador/gateway e fallback local. Resposta estruturada validada e conferência de especialidade com catálogo ativo; se classificação estiver indefinida, conservar relato e encaminhar triagem geral. Distinguir dado declarado, inferência orientativa e desconhecido; não inventar diagnóstico, marca/modelo, localidade, disponibilidade, modalidade certa ou preço. Confirmar somente lacunas indispensáveis, permitir correção e priorizar localização previamente conhecida/validada. Dossiê-alvo: descrição original, resumo/objetivo, equipamento, marca/modelo e erro quando informados, sintomas, contexto, modalidade e especialidade orientativas, região/fonte, lacunas, origem/UTM sanitizada, evidências autorizadas e UUID após persistência. Não afirmar que todos esses campos já estão modelados.
- Ação explícita abre diretamente o modal/sheet canônico preenchido, sem confirmação obrigatória redundante da categoria. Meta de duas ações principais: preparar atendimento e continuar pelo WhatsApp, condicionadas à revisão, dados mínimos e consentimento. A experiência atual candidata ainda possui registro explícito seguido do CTA WhatsApp; encurtamento adicional depende de idempotência/feedback e homologação, não de contornar persistência ou consentimento.
- `contact_messages` é fonte de verdade para este funil público; `/admin/mensagens` é sua caixa existente. Preservar registro canônico, retorno confirmado, protocolo UUID, erro verdadeiro e acompanhamento privado; abertura/tentativa de WhatsApp não comprova envio, entrega, aceite ou pagamento. Não expor contexto interno, contato de técnico, segredos ou dados dispensáveis no handoff. A integração Sheets #555 projeta o registro existente por UUID, mantendo mesma planilha/24 cabeçalhos, atualização da linha, writer único, RAW, retentativas controladas e ausência de duplicata. Não bloquear handoff após persistência canônica por falha da projeção. Não ativar transferência de dados sem OAuth mínimo, ACL, finalidade/retenção/exclusão, consentimento, token server-only, corte e piloto isolado; não confundir abertura do WhatsApp com confirmação. Respeitar o contrato H4C vigente.
- Motion: aplicar método Emil + Reanimate já documentado, com animações funcionais e discretas; preservar SSR, SEO, CWV, teclado, foco, reduced-motion e identidade do portal. Sem pacote novo ou scripts externos automaticamente; M1 #635 e frentes M2/M3 permanecem seletivas e não compõem a #630 por inferência.

#### Checkpoint reconciliado da ordem executiva — distinguir código e produção

- Feito: #627 motor/dossiê (`7e1e81fd`), #628 método motion (`c8344859`), #635 Home M1 e #636 composer premium (`99fbbe32`), integrados à main. #646 reforçou escopo oficial. Candidata #630 (`5795891d368677e4c75a00d7c1ba60318672190d`, 13 arquivos, 9/9 workflows SUCCESS; Chromium local isolado 3/3 larguras, sem PII real ou chamadas externas) inclui #627 + #636; a candidata contém dossiê resumo/equipamento/sintomas/urgência/próximo passo e modalidade orientativa, handoff direto e fallback. A prova local não é homologação de gateway, gravação real ou admin autenticado.
- Produção reconsultada (Vercel e observação do domínio): V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d`, `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; rollback V4.1 `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L` READY. Home ainda mostra “Sugerir categoria”; caixa administrativa requer sessão válida. Nenhum deployment para HEAD #630; último HTTP 402 quota diária/retry-after ainda impeditivo. Não contornar, duplicar release, trocar plano, promover main divergente ou repetir QA local aprovado. Aguardar quota, revalidar base e HEAD, preview protegido, QA hospedada e admin autorizado, depois promoção seletiva com smoke e documentação do READY.
- Em andamento / pendente: #555 Draft, desativada: `82a4b5169da69646ef35325fba2d4ed8853e8360` reforça controle persistido de frequência de retentativas (5/10/20/40/60 min, teto de 60; cooldown sem chamadas Google/portal; reset no sucesso, fail-closed em estado inválido), com quatro cenários sintéticos do Apps Script aprovados; CI do novo SHA **2/2 SUCCESS**, runs 46350478822/46350478823 (Test e Build aprovados); homologação externa pendente. Não confundir backoff com lease entre projetos, nem testes sintéticos com transferência real. Gate OAuth, privacidade/retenção, corte, escritor único/lease e piloto isolado continuam abertos. A planilha não está sincronizada. Separar #555 da #630.
- Após liberar #630: medir e resolver somente lacunas comprovadas do dossiê, etapas redundantes, protocolo/registro/WhatsApp e admin, sem dupla coleta; validar anexos/voz somente se houver infraestrutura segura. Conciliar M1 #635, #641 e #643 conforme a frente visual, sem alterar LPs. Documento de evidências: [AI_TRIAGE_DOSSIER_2026-11-30.md](qa/AI_TRIAGE_DOSSIER_2026-11-30.md); usar também #306 como fila comum. Zero fila Lovable/Max, dados reais ou alteração de infraestrutura nesta rodada documental.


#### R3.1 — detalhes declarados do dossiê (30/11/2026)

- Escopo exclusivo de desenvolvimento da Home oficial: extrator determinístico de marca, modelo, erro e contexto quando explicitamente identificáveis (rótulos e padrões conservadores associados ao equipamento). Não inferir diagnóstico, fabricante/modelo não informado ou contexto ambíguo; rejeitar capturas sensíveis/duvidosas; não fazer nova chamada IA. A revisão do dossiê mostra os mesmos rótulos que o registro canônico, somente no fluxo preparado da Home e enquanto o relato permanece inalterado. A edição continua invalidando o dossiê anterior.
- Os detalhes adicionais são derivados do próprio relato e inseridos na mensagem canônica antes do status/cauda CRM, sem mudar schema, ID, consentimento, WhatsApp ou parser Sheets. Se o conjunto redundante ultrapassar 3.000 pontos de código, preservar o relato e dossiê anterior completos em vez de bloquear um pedido que era válido. LPs congeladas e fluxos sem opt-in mantêm o contrato anterior. Sem logs, cliente real, dados externos ou Lovable.
- Desenvolvimento sobre main conciliada `258f7154eee816617a1925b26f8aef2dcce353c4`. #630 permanece candidata seletiva independente no HEAD 5795891d, sem deployment e com quota 402 ainda registrada; não alterar esse HEAD ou criar release concorrente. #555 (82a4b516, 2/2 SUCCESS) segue Draft/desativada, gates externos pendentes. Motion #641/#649 são frente paralela; preservadas. CI e QA do novo recorte registrados na PR de desenvolvimento; após publicação #630 e seu GO, transportar somente deltas elegíveis sobre o READY vigente, sem promover main divergente. Não considerar integração documental/código como deploy.


#### R4.1 — duas ações principais, handoff após confirmação (30/11/2026)

- Continuidade da #650 integrada em `f6fee24f5790d44b9de58afcf1ba3badaa576c95`, CI 7/7, readback 7/7. Main conciliada na base `9ecc843d71c00fdb816085b2d0760eb3c86312bf`; contribuições administrativas #651/#652 e cobertura #653 preservadas. O composer preparado oficial (`portal-home-sintoma`, modo gerenciado) passa a mostrar **Continuar pelo WhatsApp**: o próprio clique explícito, com ciência de compartilhamento e consentimento, registra o UUID canônico, aguarda confirmação do INSERT e somente então tenta navegação na mesma aba. Sem popup antecipado, reenvio, novo endpoint, mudança de consentimento obrigatório, regra comercial, LP congelada, banco, dados reais ou custo Lovable. Durante a gravação, a revisão fica desabilitada apenas nesse fluxo, preservando os dados submetidos.
- A fase de navegação é independente da persistência: erro de navegação não torna o registro incerto, nem dispara novo INSERT; recibo e link manual continuam disponíveis. Fechamento/desmontagem antes da confirmação impede navegação tardia. Rejeição conhecida, duplicata e confirmação incerta nunca encaminham. Abertura/tentativa não comprova envio ou recebimento. O evento analítico existente é opcional, sem UUID/PII e não representa registro durável do handoff — este permanece uma pendência distinta a implementar com autorização e segurança.
- QA prevista na PR: testes sintéticos dirigidos de consentimento, ordem INSERT/ack/handoff, dupla ação, falha, fechamento tardio e LP/fluxo legado; CI exato e readback antes de merge; QA hospedada e admin dependem de release. #630 mantém HEAD `5795891d368677e4c75a00d7c1ba60318672190d`, 9/9; zero deployments Vercel para esse SHA, quota 402 ainda dentro da janela anterior. Produção V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`. Não alterar #630 nem criar release concorrente. #555 permanece Draft/desativada (82a4b516), #641/#643 motion em frente paralela (M2 14/14 no f58df668). Após GO da #630, reconciliar deltas R3.1/R4.1 e validar seletivamente. Anexos/voz, OAuth/retenção/escritor único e piloto isolado, tentativa durável WhatsApp e publicação continuam abertos. Não confundir CI/merge com produção.


#### R5.1 — tentativa durável vinculada ao protocolo (30/11/2026)

- Continuidade R4.1 #655, integrada `11be9d50acd2064cf51acc10307dc4f7af6c8240` (CI 7/7, readback 4/4). O esquema atualmente comprovado não dispõe de timestamp da tentativa; o visitante somente insere, e leitura/atualização são administrativas. Não tratar analytics, `updated_at`, status administrativo ou intenção do CTA como prova de abertura, envio, entrega ou pagamento. Sem outra tabela de solicitações, outra planilha ou painel.
- Preparada proposta aditiva `docs/sql/eut-contact-messages-handoff-attempt-proposal-20261130.sql`: SHA-256 de credencial aleatória de 256 bits gerada no fluxo, expiração de 45 minutos atribuída pelo servidor, timestamp do primeiro pedido de encaminhamento. Hash/expiração imutáveis, timestamp protegido contra INSERT forjado e UPDATE administrativo/público; RPC SECURITY INVOKER executável somente por service_role (sem SECURITY DEFINER, sem ampliar RLS ou grants da tabela). Validação de UUID + receipt, atualização condicional atômica, replay idempotente sem atualizar status/updated_at. Registros históricos não recebem backfill e permanecem sem marca de tentativa. Um marcador representa tentativa registrada imediatamente antes da navegação, não prova que WhatsApp abriu; ausência significa sem evidência registrada, não prova abandono. A capacidade expira e não revoga acesso ao pedido; a chave bruta deve ficar somente na memória do intake, jamais em URL, sessão, texto WhatsApp, logs, analytics, planilha ou exportação.
- Adaptadores staged de geração da credencial e gravação server-only com transporte injetado, desligados por padrão e sem rota, import em runtime, credencial real ou alteração do funil. Retorno enum privado, resposta futura do handler deve ser genérica e rate-limited, sem expor registro. O gate existente de PostgreSQL descartável inclui replay do contrato original, tentativa válida/negada, cross-UUID, expiração, anti-forja e RLS; testes unitários validam SHA-256, entrada/replay e erro sem retentativa cega. Não aplicar SQL em produção a partir desta PR; autorização expressa, paridade do schema/roles, backup recuperável, execução auditada e advisors, revisão da superfície API, controle de privilégios do servidor e QA hospedada são gates obrigatórios. Depois, conectar a R4.1 e projetar apenas timestamp autorizado em /admin/mensagens e eventualmente coluna existente da #555 (rotular tentativa, nunca confirmação), sem enviar segredo ou PII adicional. Em erro/timeout do registro de tentativa, preservar o pedido canônico, apresentar fallback e não declarar gravação. A ativação não pode bloquear o atendimento por indisponibilidade externa.
- Main conciliada `49b5d8b0c7a15f509cd0d2b0f4f16fe803ec7402`, frentes #656/#657 administrativas preservadas, #630 `5795891d368677e4c75a00d7c1ba60318672190d` candidata única, V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, quota 402/24h anterior, #555 Draft/inativa `82a4b516`, motion #641/#643 em andamento. CI exato, merge/readback documentados na PR da rodada; sem novo deploy, SQL produtivo, mensagem real, dados de clientes, Lovable ou LPs. Restam publicação seletiva, ativação/homologação do handoff, Sheets, motion e opcionais/QA.
