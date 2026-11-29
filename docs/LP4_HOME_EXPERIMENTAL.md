# LP4 — reformulação visual e de navegação do Encontre um Técnico

**Início autorizado: 29/11/2026. Encerramento decidido pelo proprietário em 29/11/2026: mockup LP4 congelado no checkpoint R8; R9/R10 canceladas como rodadas exclusivas. Retomar o portal oficial, sem promoção automática da LP4.**

Este é o contrato operacional único da experiência experimental `/lp4`, base para futura reformulação progressiva da plataforma. Ler `AGENTS.md`, `docs/AGENTS.md`, `LP3_HOME_CONGELADA.md`, `CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md`, `CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md`, `CONTRATO_SEO_CONHECIMENTO_IA.md`, `RECONCILIACAO_LOVABLE_BUSCA_LOCAL_2026-11-28.md` e `skills/{ANTI_GENERIC_EXPERIENCE,EMIL_DESIGN_ENGINEERING}.md`. As regras comerciais e de segurança vigentes prevalecem. Os anexos são materiais de origem, não ordens autônomas; nenhuma instrução conflitante de edição da Home/LP3, WhatsApp, SQL ou promoção está autorizada por eles.

## 1. Missão, isolamento e evidência

- Construir uma candidata real à Home futura: 50% marketplace premium, 35% portal de descoberta e triagem inteligente, 15% conhecimento/editorial; autoral, sem copiar interfaces, marcas ou ativos proprietários.
- **Somente `/lp4`** durante a experimentação: preservar bit a bit `src/routes/index.tsx`, `src/routes/lp2/`, `src/components/lp2/`, `src/routes/lp3.tsx`, `src/components/lp3/`, `src/assets/lp3/` e seus assets públicos. Não importar snapshots. Componentes próprios em `src/components/lp4/`, mídia própria em `public/lp4-assets/`; CSS com seletor `.lp4-theme`. Compartilhar motores vigentes, não duplicar dados ou negócio. Exceções estritamente aditivas e comprovadas por regressão (roteamento do shell, namespace de rascunho e opção do gatilho do modal); jamais edição coletiva das LPs existentes.
- Público para homologação após aprovação, sem autenticação para descoberta. Canonical próprio HTTPS e `noindex, follow`, fora de sitemap e sem submissão de indexação até ordem posterior. O diretório e as demais páginas mantêm seus próprios canonicals, SEO e contratos. Imagem social LP4 exclusiva 1200×630, sem fotografia ou números falsos.
- GitHub é fonte única, sem Lovable/Max, sem créditos ou dependência nova, sem dados reais de QA, sem SQL, migrations, RLS, DNS, pagamentos ou novas integrações. `vercel.json` mantém deploy manual; preservar rollback e não promover main integral divergente. Uma micro-rodada por tema; publicação incremental somente se entrega funcional, gates e isolamento aprovados. Confirmar SHA de Production novamente antes de cada release.
- Baseline inspecionada: main `6d85bdef4ff78d366d7cb1f865a6d8b75d36b485` (H2A #529); produção READY `2c40ab1f162a1cadd2506eb359b7b94b4c1e979f`, `dpl_GdAFyBqmZEEFir4JMtAJ3Xv1MW9D` (alias oficial confirmado). Diff entre árvores: 84 arquivos; não é seguro promover a main integral por inferência. O núcleo público de rota Home, LP2/3, sitemap e busca não está no diff inspecionado, mas existem alterações administrativas e outras. Base visual documentada em `skills/EMIL_DESIGN_ENGINEERING.md` (390/1440, 27/11); não confundir com QA de LP4.

## 2. Direção visual — Console Técnico de Precisão

Três palavras: **precisão, proximidade, confiança**. Cliente residencial ou empresa chega com um sintoma/problema, muitas vezes sem conhecer a especialidade ou modalidade; a interface reduz o tempo para a escolha. A navegação evolui de rótulos técnicos a necessidades, modalidades, guias e profissional compatível. Headline humana: “Qual problema você precisa resolver?”; promessa complementar: profissional certo para seu equipamento, negociação direta. A marca EUT existente permanece.

- Fundo marinho profundo `#0a1628`, superfície de console `#111d35`, acento ciano `#00e5ff` (no escuro; não usar ciano claro como texto em fundo branco), corpo Manrope, títulos Sora (fontes já carregadas pelo root). Contraste, foco e tipografia em escala responsiva. Composição editorial assimétrica: protagonista à esquerda e console/elemento útil à direita no desktop; no mobile, ação antes de mídia. Não reproduzir o layout LP3.
- Usar ícones Lucide e fotografia contextual autorizada quando houver propósito; nunca simular perfis, reviews, presença, números, certificação, cadastro verificado individualmente ou disponibilidade. Perfis autodeclarados, elegibilidade e cobertura verificáveis conforme contratos. “Sem comissão sobre orçamento” somente conforme regra comercial atual; explicar a tarifa de acesso a contato separadamente, sem inventar gratuidade ao cliente.
- Referências conceituais: Airbnb para localização contextual, Perplexity para linguagem natural, GetNinjas para organização por necessidade, Linear/Apple para clareza e acabamento, Awwwards para direção de arte. Princípios locais de TasteSkill, Transitions.dev, React Bits e Emil Kowalski; não instalar bibliotecas ou copiar material. Motion: R1 deliberadamente estática, feedback hover/foco sem loops/entrada, sem `transition: all`; elaborar superfície/propósito/frequência/duração/easing/fallback em R9; respeitar reduced-motion, teclado, contraste, Escape, foco e toque.
- Evitar blocos redundantes: canais externos, valores/missão/visão genéricos, etapas centradas no prestador, CTAs repetidos, recrutamento duplicado e expansão nacional interna. Não transportar `CanaisDeAtendimento`, `ValuesSection`, `StepsSection`, `FindOneSection`, `JoinNetworkSection`, `CtaBand`, `HomeTechnicianJoin`, `HomeCommunityInvite` ou slot patrocinado canônico para LP4; nada é removido da rota oficial. Política de monetização e consentimento existentes permanecem; nenhum ajuste de carregador de anúncios nesta rodada.

## 3. Arquitetura de navegação — 7 superfícies agrupando as 14 seções originais

| Superfície | Experiência final planejada | Contrato |
|---|---|---|
| Header + orientação regional | Encontrar técnicos, especialidades/soluções, guias, preços quando houver rota real, sou técnico, conta; localização compacta e editável | links reais e navegação acessível; sem GPS automático |
| Hero console | Abas Busca rápida e Descrever sintoma; busca serviço/categoria, município/UF e filtro opcional de modalidade declarada; autocomplete por teclado e chips de sintomas | catálogo vivo, IBGE, filtros canônicos, confirmação de seleção; entrada sem cadastro |
| Descoberta contextual | Especialidades ativas, problemas frequentes, guias/soluções e preços fundamentados; grid assimétrico sem limitar catálogo a quatro categorias | CFTV, computadores, redes e impressoras são prioridades editoriais, não lista exclusiva; preservar seleção/local/origem |
| Matriz de atendimento | Presencial no endereço do cliente; coleta/reparo em bancada/entrega; remoto | nunca encaminhar padrão para endereço do técnico; modalidade declarada ≠ inferida; classificação conservadora H2A |
| Profissionais e transparência | Vitrine regional de elegíveis reais, especialidade, cidade-base/área atendida, modalidade declarada e informação pública | sem contato privado, sem técnicos distantes como locais; ordenação antes de paginação; preços e tarifa distintos |
| Atendimento e conhecimento | Ajuda contextual no modal/sheet, triagem local + IA opcional, FAQ, guias, preparação e como funciona | rascunho, consentimento, origem, contexto, confirmação verdadeira; sem múltiplos funis ou chamadas involuntárias |
| Footer + comunidade | Cobertura regional com fonte real, uma chamada de cadastro gratuito, manifesto de valorização do técnico, termos/privacidade/cookies | sem faixas de contato operacional, marca antiga ou endereço privado; preservar informação legal obrigatória e rotas autênticas |

As 14 seções são objetivos de conteúdo, não obrigação de 14 blocos verticalmente redundantes. Mobile 390/768/1440; avaliar barra inferior Início/Buscar/Guias/Pedir ajuda/Conta em R9, sem sobrepor teclado, consentimento ou modal. 320px como teste extremo. Rota de conta usa autorização existente; não presumir papéis. Não criar rota fictícia de preços: interligar conteúdo existente onde aplicável.

## 4. Inventário real e reuso

- `src/routes/index.tsx` e `src/routes/lp3.tsx`: referência para contratos atuais; não copiar ou alterar. Ambos usam `useActiveCategories`, `useActiveServices`, `SearchableChoice`, `SearchMunicipalityChoice`, `discoveryChoices`, `resolveDiscoveryChoice`, `useRegionalSuggestion`, `ManualSearchGps` e `/tecnicos` com parâmetros existentes. `src/routes/tecnicos.index.tsx` valida `especialidade`, `servico`, `cidade`, `uf`, `bairro`, `regiao`, `prioridade`, `pagina`; o filtro opcional `modalidade` passou a existir em H2B2A, já publicado. R4 reutiliza `SERVICE_MODALITIES` e `isServiceModality`; o diretório filtra declarações antes de paginação, sem inferir disponibilidade ou filtrar no cliente por página.
- `src/lib/nearby-discovery.ts` resolve apenas seleção confirmada/inequívoca; `useMunicipalities`/`MunicipalityPicker` e catálogo IBGE; `safeNeighborhood`; preservar precedência escolha explícita > contexto > IP aproximado corrigível. GPS somente clique informado. Sem local inventado.
- `src/components/problem-assistant.tsx`, `src/lib/problem-triage.{functions,local}.ts`, `@lovable.dev/ai-gateway`: reaproveitar servidor existente; não criar API paralela sem lacuna comprovada. Em R6 avaliar rate limit server-side (proposta 5 triagens/sessão), timeout de 10s, validação de esquema/slug, fallback local, testes com mock 20 sintomas, meta >80% de classificação útil e latência medível; evitar tratar sugestões como diagnóstico técnico. IA só após clique, sem chamadas por letra/carregamento, sem dados pessoais, sem chave no cliente, sem uso pago novo sem autorização; categoria e modalidade compatíveis com catálogo e evidência. Recomendar preparativos seguros, não instrução arriscada.
- `openFreeHelp` → `FreeSearchHelp` (dialog/sheet lazy) → `AssistanceFunnel` → `contact_messages`; não confundir com `service_requests` autenticado. Reaproveitar rascunho, foco, Escape, consentimento, validação e registro antes de WhatsApp opcional autorizado. LP4 usa namespaces `portal-lp4-geral` e `portal-lp4-sintoma` para o modal, `lp4-search` para filtros canônicos confirmados; não reutilizar `home`/`lp3-home` nem sobrescrever outras páginas. Origin path/placement permitem atribuição; revisar UTM sanitizada e preservação de contexto em R7. Não criar lead em QA nem expor telefone/WhatsApp privado, nem simular envio.
- `src/lib/public-sitemap.ts` enumera `/`, LP2 e LP3; LP4 fica excluída, sem modificar sitemap. `__root.tsx` usa `isStandaloneVisualRoute`; somente adicionar correspondência exata LP4/LP4/; `CookieNotice` e `FreeSearchHelp` continuando canônicos. `FreeSearchHelp showTrigger={false}` evita duplicação de botão flutuante exclusivamente no shell LP4; eventos seguem ativos. A Home, LP2 e LP3 mantêm padrão anterior.

## 5. Frentes complementares incorporadas (sem execução antecipada)

| Frente do segundo material | Decisão de evolução |
|---|---|
| 1. Reformular Home/LP3 | Redirecionada integralmente à LP4; direção Console Técnico de Precisão, sete superfícies, CTAs sem redundâncias. Não editar arquivos-alvo LP3 sugeridos pelo material. |
| 5. Triagem por sintoma/AI Gateway | R3 prepara abas; R6 evolui motor existente, R7 integra contexto; orientações verificadas, fallback gratuito, limites e testes. Pseudocódigo do material não substitui segurança nem taxonomia real. |
| 3. Publicação e SEO | R8 prepara metadados, links e schemas pertinentes; R10 valida/homologa. Durante experimento noindex, fora do sitemap; não solicitar Search Console, indexar LP4 ou substituir SEO da Home e categorias. Preservar sitemap index e sub-sitemaps, canonical, robots, JSON-LD, vercel.json e rollback. Publicar manualmente apenas SHA aprovado e isolado. |
| 4. Demandas pendentes admin | Backlog pós-LP4, avaliar `/admin/demandas`, `admin-request-queue`, métricas e `admin_search_metrics` existentes. Filtros cidade/UF, categoria, período/status/modalidade quando reais, tabela ordenada/paginada, agregados cidade/categoria/tempo/modalidade, estados vazios e autorização server-side. Não criar novo painel ou tabela sem lacuna comprovada; admin é autorizado a ver dados operacionais conforme proprietário, indicadores agregados não expõem indivíduos; sem alterar privacidade de clientes neste escopo. Usar Recharts já presente se pertinente. |
| 2. Notificações WhatsApp | Backlog pós-LP4 independente e sujeito à regra comercial. Não executar Edge Function, OTP, migration, envio, API paga ou log novo nesta reformulação. `wa.me` com telefone privado do técnico no cliente é proibido, inclusive retorno de URL codificada sem autorização de acesso ao contato. Se houver implementação futura, usar persistência e consentimentos verificáveis, autorização server-side, opt-in técnico e cliente, contato permitido, logs minimizados, distinguir clique de envio/entrega; nada automático sem canal e autorização específicos. |

Não usar a frase “Cadastro verificado individualmente” nem cidades exemplificativas como prova de cobertura: o portal tem cadastro livre e disponibilidade conforme dados efetivos. As cinco frentes não se tornam cinco trabalhos paralelos; primeiro LP4, demais backlog explícito.

## 6. Roadmap e gates

| Rodada | Entrega delimitada | Estado |
|---|---|---|
| R1 | Contrato permanente, estrutura SSR isolada, shell local, entrada funcional no diretório/guia/ajuda, noindex/OG e testes de isolamento | Integrada (#531); CI 9/9 e QA visual PASS |
| R2 | Direção de arte detalhada, header contextual, mapa de navegação e hierarquia de página | Integrada (#535), publicada READY e QA público PASS |
| R3 | Hero console; busca rápida, seleção real serviço/município, rascunhos separados; sem chamadas IA | Integrada (#537), publicada READY e QA público PASS |
| R4 | Especialidades, sintomas e matriz de modalidades declaradas/triagem | Integrada (#541), publicada READY conforme relatório final da PR |
| R5 | Profissionais elegíveis/cobertura/ordenação real antes de paginação | Integrada (#545), publicada READY conforme relatório final da PR |
| R6 | Triagem contextual, fallback, testes/mock e limites | Integrada (#552), publicada READY; classificação determinística sem IA paga |
| R7 | Modal/sheet, contexto confirmado, feedback, persistência verdadeira, acesso comercial existente | Integrada (#560), publicada READY |
| R8 | Preços, links úteis, conhecimento, FAQs e SEO experimental | Integrada (#564), publicada READY e QA real; checkpoint final |
| R9 | Motion funcional, acessibilidade, responsive, bottom bar e consentimento sem sobreposição | Cancelada como rodada exclusiva da LP4 |
| R10 | Homologação integrada, residual, documentação, release experimental e critérios de promoção explícita | Cancelada como rodada exclusiva da LP4 |

Gates: build, TypeScript, Vitest e workflows aplicáveis sem afrouxar; lint quando gate existente; SSR HTTP 200, metadados próprios, canonical, noindex, sitemap excluído, links/deep links, foco/teclado/Escape, acessibilidade, contraste, reduced-motion; QA 390/768/1440 (320 extremo), texto longo, vazio/erro/loading, consentimento, sem dados reais; preservar Home/LP2/LP3 por diff e regressão. Metas LCP ≤2,5 s, CLS ≤0,1, INP ≤200 ms quando medido com método real. Não declarar métricas a partir de aparência ou build. Acompanhar conversão sem inventar solicitações. Publicação exige release isolada sobre último Production READY, checks reais, alias/rollback e HTTP após deploy; merge não equivale a publicação. Promoção de `/lp4` para `/` **só com autorização posterior explícita**, comparação de experiência/conversão/performance, privacidade e SEO, e plano de reversão.

## 7. Registro incremental

- R1: arquivos próprios `src/routes/lp4.tsx`, `src/components/lp4/{shell,home,theme.css,isolation.test.ts}`, `public/lp4-assets/social-preview.jpg`; rota registrada por gerador TanStack. Extensões compartilhadas restritas à seleção do shell exato, controle opt-in do botão flutuante e escopo de rascunho. Metadados noindex/canonical/OG; não submeter sitemap. CTAs usam rotas oficiais e ajuda contextual real. Não há tela de busca fictícia, IA ou perfil simulado, nem mudança de regra comercial.
- R1 verificações locais: instalação Bun 1.4.5 com lockfile congelado, build TanStack/Nitro PASS e TypeScript PASS; 7 suítes direcionadas, 39 testes PASS (LP4, LP2, sitemap, roteamento, rascunhos, modal e portal-help). SSR pelo servidor de desenvolvimento: `/lp4` HTTP 200, canonical próprio, noindex, H1 e shell presentes; imagem social HTTP 200 `image/jpeg`, 1200×630. `vite preview` local retorna 500 por procurar `dist/server/server.js` enquanto Nitro gera `.output/server/`; Chromium local não tem executável funcional e o download Playwright foi bloqueado. QA real 390/768/1440 e revisão de consentimento continuam pendentes; nenhuma afirmação de aprovação visual, Core Web Vitals ou Production.
- R1 atualização: PR #531 integrada na main em `c9262582557b53218358a662ebcfa50d246a06e0`; 9/9 workflows PASS e Chromium real 390/768/1440 PASS pelo navegador alternativo, conforme evidência registrada na PR. Não houve deploy da LP4 na R1.
- R2 base: main `038a48c4ffc7b50d39b36c323e0282d47f239be1`; Production READY `7874771ba9fba862b16a3d9e1ebf9786ac9af0ff` (`dpl_DaNZWWDyxso58TKFHeeouXEWDwtG`) no início da rodada. 131 caminhos divergentes; release não pode promover main integral.
- R2: `navigation.tsx` torna a marca legível com símbolo existente, separa conta/cadastro profissional e mantém destinos oficiais de serviços, guias e cobertura; desktop e mobile com menu disclosure, aria-expanded, conteúdo oculto e retorno de foco via Escape. Hero assimétrico com grid estático discreto, tipografia responsiva, três atalhos funcionais e ações primárias sem duplicação de funil; matriz editorial diferencia visita ao cliente, coleta/entrega e remoto, sem inferir modalidade individual. Footer agrupado por intenção. Estilos exclusivamente .lp4-theme; busca real, município e triagem continuam R3+.
- R2 gates locais: TypeScript e build PASS; 19/19 Vitest em 4 suítes direcionadas. Chromium real em 320/390/768/1440: SSR 200, canonical/noindex, sem overflow horizontal e erros JS, menu mobile abre/fecha com foco restaurado, ajuda contextual abre e fecha com Escape e restauração de foco. Requisições externas bloqueadas durante QA (sem dados reais); não implica medição de performance ou confirmação de backend em produção. Nenhum arquivo de Home/LP2/LP3 alterado.
- R2 atualização: PR #535 integrada em `4ca9dadaee6d36d70d6c855da61cd71196f5e1fa`, CI #723 PASS. Release R1+R2 isolada `c0110a67b98da087de13e99112c19fba83fea24f` sobre `7874771ba9fba862b16a3d9e1ebf9786ac9af0ff`, Vercel `dpl_3YJJSDM92UuSakSNLk8oDPiGsmeW` READY no domínio oficial. 28 testes direcionados e Chromium 320/390/768/1440 na árvore release; HTTP 200 para /, /lp2, /lp3, /lp4 e sitemaps; LP4 noindex/canonical próprio, ausente no sitemap base, LP3 presente; modal aberto/fechado sem envio real. Tentativa cancelada antes de build pela regra de prefixo release: corrigiu-se somente a mensagem de commit, sem alterar configuração. Rollback anterior `dpl_DaNZWWDyxso58TKFHeeouXEWDwtG`.
- R3 base: main `f6f3d705e6be74a933aa1816443e293ab6d8dabf` e Production READY R2 acima. Não levar H2B ou outras mudanças de main para produção via LP4.
- R3: `search-console.tsx` usa `useActiveCategories`, `useActiveServices`, `discoveryChoices`, `resolveDiscoveryChoice`, `SearchableChoice` e `useMunicipalities` existentes. Escolha explícita por teclado/toque, sugestões sem acentos e limitadas, estados de carregamento/erro/vazio, UF + município IBGE obrigatório para pesquisa regional, troca de UF invalida município. Somente IDs confirmados na sessão (45 min); revalidação a cada uso. Navegação canônica /tecnicos com especialidade/serviço/cidade/UF/prioridade regiao/página 1, sem texto de sintomas na URL. Todas as especialidades exige confirmação; diretório nacional é escolha deliberada. Sem localização automática/GPS, preços, modalidade inferida, dados inventados, IA ou novo backend. Alternativa nacional se consulta de municípios falhar, sem rotular texto livre como IBGE.
- R3: duas abas com setas/Home/End e foco, formulário de sintoma local abre o modal canônico com município/UF e descrição, sem enviar solicitação. Texto livre permanece na memória da LP4; rascunho do modal usa `portal-lp4-sintoma`, distinto de `portal-lp4-geral`; não inclui texto livre em URL/analytics. R6 será a triagem inteligente; R7 complementará a integração contextual. Mantém R2 header/rodapé, modalidades e CSS escopado; CTA de início ancora o console. Sem motion decorativo.
- R3 gates locais: TypeScript, build e 26/26 testes em 6 suítes PASS (seleção pelo teclado, filtros exatos, ausência de pesquisa implícita, UF trocada, falha do catálogo e retry, sintomas/contexto, isolamento e revalidação do rascunho). Chromium real 320/390/768/1440 PASS com respostas de catálogo/IBGE interceptadas e demais requisições externas bloqueadas: SSR 200/noindex, autocomplete hidratado, troca de abas por teclado, sem overflow/erros JS, abertura/fechamento do modal e retorno ao gatilho. Fixtures apenas de QA, não publicadas; backend real e navegação pública serão verificados após o deploy. As métricas Core Web Vitals não foram medidas.
- R3 atualização: PR #537 integrada na main em `b008022a094598dae306212a03750c344682df13`; 4/4 workflows PASS. Release isolada `40000a3649c97e3c55ef46e7d5bde3a45d1c1fca`, deployment `dpl_6sso4GC5a61Arbp6K1RXGRq4HrvW` READY sobre Production H2B2A atualizada, sem rollback de outras frentes. QA público: Redes e conectividade + São José dos Pinhais/PR, 0 locais, 7 alternativas separadas, botão Voltar restaura município; sem envio de lead/pagamento. /, /lp2, /lp3, /lp4 e sitemap base HTTP 200; noindex e exclusão de sitemap confirmados. Duplo shell momentâneo durante navegação pendente visto em QA: tratar na R9, sem alteração global agora.
- R4 base main `a752bf58ef2147063c57921a2adeb1dfeaa2e5b8`; Production READY mais recente `f16fdf5bdde425b7bd1ccfc8e1346f8c5f755837` (`dpl_W1TLvUJRzrBoR31H2vkrE2kB56Mn`) inclui H2B2B; preservar essa evolução.
- R4: `discovery.tsx` e `modalities.tsx`, CSS escopado, catálogo compartilhado uma vez entre vitrine e console pela Home. Quatro cards de especialidades em destaque quando ativas, demais categorias ativas acessíveis sem limite fixo; ícones, descrições reais e fallback. Cinco exemplos editoriais (não ranking medido), apenas quando suas categorias estão ativas; links canônicos /servicos/$categoria, /guias; orientação conservadora do contrato H2A, sem diagnóstico, classificação de disponibilidade ou chamadas IA. Ações explícitas levam ao console com foco, mantêm UF/município e filtros; exemplo preenchido somente se vazio ou outro exemplo ainda não editado, texto próprio preservado, edição remove sugestão de categoria. Modalidade opcional usa contrato publicado H2B2A, incluindo três caminhos editoriais (presencial no cliente, remoto, coleta/reparo/entrega) e códigos declarados de bancada/híbrido no seletor; logística a combinar, nunca visita padrão ao endereço do técnico. Persistência isolada da escolha na sessão, sem dados novos, sem filtrar automaticamente por sintoma. Não promete cobertura ou disponibilidade; vitrine regional R5 e triagem R6.
- R4 gates locais: TypeScript e build PASS; 31/31 testes em 7 suítes (catálogo ativo/extras, estados de falha/vazio, links canônicos, escolha real, contexto, modalidade allowlist/rascunho, preservação do texto/município; regressões R3). Chromium real com fixtures 320/390/768/1440 PASS: SSR/noindex, atalhos e categoria, filtro, município preservado, substituição de exemplo intacto, texto próprio preservado, modal e foco/Escape, sem overflow ou erros JS; requisições externas bloqueadas, nenhuma escrita real. Sem medição de Core Web Vitals. Gates remotos e QA público no registro da PR.
- R4 atualização: PR #541 integrada e release isolada `6a64a43c83753b274d06af0629b121bef27d2212`, deployment `dpl_GvHSViBSpc3gP5x9pyfd8En4J6iW` READY conforme relatório final da PR, 32 testes na árvore release. H3 publicada posteriormente: Production READY `bd849154e1a8b8424121aba1cf45833b66184772`, `dpl_GAxSym7ZNvVYitPCqZrQCTuQ86tk`, alias oficial confirmado no início da R5. Preservar H3.
- R5 base main `dddf3e3c9914e43705e818bb1f009bcf4cd3f698`; atualização documental concorrente `5a7ab6e63032b90ea2f365c208e5c8a74a1fbf2a` preservada na integração. Prévia regional sob ação explícita depois de confirmar os mesmos filtros da busca principal. Reutiliza listApprovedTechnicians e groupTechniciansByDeclaredArea; até três perfis locais elegíveis em ordem canônica, cidade-base e cobertura declarada distinguíveis, modalidade quando declarada, categorias e perfil público. Alternativas não locais não são apresentadas como próximas; diretório completo preserva filtros. Sem consulta automática, preço, disponibilidade, contato privado ou duplicação do backend. Estados loading, vazio, erro/retry, cancelamento lógico de respostas obsoletas, foco no resultado e ajuda contextual usando modal canônico. CSS exclusivo LP4; nenhum arquivo de Home/LP2/LP3, rota compartilhada ou contrato comercial modificado.
- R5 gates locais: TypeScript e build PASS; 32 testes direcionados e suíte completa 1.041/1.041 (199 arquivos) PASS. Chromium real 320/390/768/1440 com backend fixture local: SSR/noindex, autocomplete por teclado, prévia, elegibilidade, cobertura entre municípios/UF, exclusão de não locais, reset após alteração de filtro, sem overflow ou erro JS. Fixtures temporárias e requisições externas bloqueadas; sem dados reais criados, sem medição de Core Web Vitals. CI remoto, release isolada sobre Production READY reconfirmada e QA público pendentes. Contagem: 4/10 publicadas, R5 candidata.
- R5 atualização: PR #545 integrada em `c6f875c282b8de85a16a62a3fe63ec0566130b6c`, CI #756 PASS; release isolada `54c85492ff8f80eec3c05a33c3501c4beb2606ca`, Vercel `dpl_FSRsq6Wt3BKvYY15keHqxM421ows` READY. 43 testes direcionados na árvore de release. QA público: Curitiba/PR + computadores sem retorno local naquele momento, alternativas visíveis; perfis positivos verificados em fixture, não presumidos em produção. Evidências na PR. 5/10 publicadas.
- R6 base: main `9b8f9995bb4f6b938e9d368cd4059e056bcdeb7d`, Production READY H4A `636ce7ca8c5cfb40819f5b245d404e2476f7b72a` (`dpl_GAtx6hf5Va1aCoysPY2SQQNA7bGM`); 132 caminhos divergentes (inclusive lockfile), por isso a release preserva a árvore de produção e sua instalação congelada. Arquivos LP4 e motores compartilhados necessários são idênticos nas duas bases.
- R6: adaptador `src/components/lp4/triage.ts` reutiliza `triageLocally` e `suggestServiceModality` sem alterar motores compartilhados. Classificação por palavras e slug canônico somente de categoria ativa, normaliza "ar-condicionado", orientação inicial conservadora (sistemas instalados: presencial no cliente), texto de 10–1.000 caracteres, análise somente por clique. Não é diagnóstico nem disponibilidade, não infere filtros de modalidade/localidade; somente seleção explícita de UF/município IBGE e modalidade declarada. Descrição, palavras e local inferido não são exportados, gravados na busca ou enviados ao gateway; permanecem em memória até ação explícita de abrir atendimento.
- R6 UI: painel compacto no console, resultado anunciado, categoria aplicável na busca por clique com foco na aba e filtros anteriores preservados; link apenas para especialidade editorial existente, descarte/reanálise, edição invalida sugestão anterior. Catálogo vazio/indisponível, empate ou ausência de sinal conservam caminho manual. Assistência canônica recebe categoria/descrição/município confirmados somente mediante CTA, não cria pedido. R7 aprofundará feedback, persistência e contexto do funil existente.
- R6 limite/decisão: servidor existente `problem-triage.functions.ts` pode chamar Lovable/OpenAI em casos ambíguos com chave configurada; não foi conectado à LP4. Sem autorização de custo e tratamento externo, sem nova API, crédito ou transmissão; rate limit de 5/sessão e timeout de 10s são requisitos da futura opção de IA server-side, não controles implementados nem necessários para esta execução local limitada. Não há alegação de IA generativa. Sem dependências de produto novas, SQL, alterações de Home/LP2/LP3 ou regra comercial.
- R6 gates: 20/20 sintomas sintéticos classificados (dois por cada uma das dez categorias conhecidas), mais negativos de empate, inativo, catálogo indisponível, comprimento, orientação remota condicionada, privacidade, revisão e integração. 71 testes direcionados; 1.085/1.085 (201 arquivos), TypeScript e build PASS na main de trabalho. Árvore isolada: 92 testes direcionados, TypeScript e build PASS. Chromium 131 real na árvore isolada, 320/390/768/1440: SSR 200/noindex, classificação por clique, confirmação de catálogo/localidade, empate, edição e aplicação de categoria sem modalidade inferida, sem overflow, erros JS, POST externo ou transmissões durante a análise. Fontes Manrope/Sora e catálogo/IBGE em fixtures locais; sem dados reais. Clique até render observado 41–930 ms (inclui automação e navegador isolado; não benchmark de produção nem Core Web Vitals). Chromium 140 alternativo falhou ao renderizar texto; repetido com 131 e aprovado.
- R6 atualização: PR #552 integrada em `f4d543468b5c1b91f30e9a6411f5f65222580aa3`, CI #771 PASS; release isolada `872eef59d00041d3fbc508a271e5fa528be68be2`, Vercel `dpl_3VPZrFLFDaWr2AcLNQ1uQSSZggbn` READY. Release SEO posterior preservou R6.
- R7 base: main `396757ffc227bbaaa1a94080b513966100940238`; Production READY SEO `c1be4a73ac7cebef25d71edf84ab4b3145cb128c` (`dpl_CtJzXcHbjB7hEBHhcovcukjx6jYD`). 141 caminhos divergentes, inclusive dependências; todos os caminhos R7 iguais nas bases. Transportar somente o delta R7 para a última árvore READY, sem promoção integral.
- R7: console/hero abrem o modal canônico com serviço/categoria, UF/município e modalidade explicitamente selecionados; texto de sintoma permanece no modal. Ajuda permite iniciar sem município confirmado (orientação regional IP/GPS/manual já existente), sem alterar a exigência IBGE da busca. Placement allowlisted `lp4-console-busca`; primeiro contexto/atribuição do pedido é preservado.
- R7: retomada explícita para `portal-lp4-geral` e `portal-lp4-sintoma` na mesma aba por até 45 minutos; protocolo, descrição e dados de contato nunca exibidos na Home. Para intenção diferente, escolher retomar ou substituir somente rascunho ainda não confirmado; proteção contra conflito expirado ou gravação pendente. Consentimento não é restaurado. Revisão compacta antes do envio, edição por etapa, foco inicial/Escape e retorno ao gatilho. Sem novo formulário, modelo, integração ou regra comercial.
- R7 segurança: somente no fluxo LP4, marca privada de confirmação pendente antes de INSERT; bloqueia reenvio do mesmo protocolo até confirmação da equipe, preserva rascunho em remount/reload, limpa marca em rejeição definitiva. Resposta tardia não sobrescreve pedido diferente nem edições atuais do mesmo ID. Sucesso e link opcional de WhatsApp somente após confirmação real. A sessão não é sincronização durável ou garantia de deduplicação cross-device. QA não cria pedido real, não envia WhatsApp, não valida CRM/Sheets em produção. Sem SQL, IA paga, DNS, alterações de preço, Home/LP2/LP3.
- R7 gates: TypeScript, build e 115/115 Vitest direcionados (12 suítes) na árvore release. Chromium 131 com catálogo/IP/IBGE e fontes em fixtures, SSR 200/canonical/noindex, revisão/edição, retomada após reload, conflito, consentimento, um INSERT simulado por viewport e confirmação apenas após resposta mock; nenhum POST externo, nenhum dado real, nenhum clique WhatsApp. Evidência final e identificadores de merge/deploy na PR. Sem alegação de performance/Core Web Vitals.
- R7 atualização: PR #560 integrada em `65974e23c4772f786ebdb1a8ff4983318e188e1b`, CI #788 e cinco gates adicionais PASS. Production H5A foi publicada em paralelo; release incremental `0fb2a1b1b76e0aebf2faf960917353bfc830d964`, `dpl_48NbBkXTm5YVBV4RZGBNMwUQzZc1` READY e QA público PASS, sem envio real.
- R8 base: main `d8160c284b6a53646ae4b662e16766a24144b896` (Admin A1.3 #561), Production READY R7 acima; 144 caminhos divergentes, inclusive dependências. Arquivos afetados e fontes editoriais iguais nas bases. Release somente delta R8, sem levar Admin à produção.
- R8 direção visual: digest editorial assimétrico e painel de orçamento, integrados à superfície de modalidades/descoberta. Uma ilustração local original, lazy com dimensões, três links compactos, quatro FAQs nativas. Sem dependência, CSS fora de .lp4-theme, carrossel ou novo motion. Atalho Custos no menu desktop/mobile e no resultado da triagem; breakpoint menu 1150 px evita overflow após novo item.
- R8 conteúdo: usa `getEnrichedServiceCategory` e `getGuideArtwork` (computadores, redes, CFTV, impressoras em destaque editorial, não ranking), links diretos para /servicos/$categoria, /guias, /cobertura e /faq. Guia sugerido somente após categoria conhecida e ativa, com título real e nova aba explicitamente rotulada para preservar descrição não enviada; invalida a recomendação quando editar sintoma ou catálogo. Categorias sem página enriquecida não geram link fictício. Não criar guia, rota, lista de profissionais ou duplicar artigo. Informação disponível mesmo sem catálogo ativo, sem alegar cobertura.
- R8 transparência: não há referências verificadas de faixa de reparo nas fontes canônicas inspecionadas; não estimar preço nem consultar base de terceiros por inferência. Separar serviço/diagnóstico, deslocamento/logística, peças/materiais e política de conveniência. FAQ canônica informa R$ 9,99 (9h–18h) e R$ 29,99 fora; mostrar somente em disclosure rotulada como política quando disponível, cobrança/liberação automática pausadas conforme funil vigente; sem oferta, checkout ou mudança comercial. Link /como-funciona. Base administrativa de preços/referências fica no contrato SEO pós-experimento, não criar dados.
- R8 SEO: title/canonical/social image/robots noindex preservados; description e OG site name coerentes com seção, JSON-LD WebPage próprio em pt-BR, associado ao WebSite canônico, sem FAQPage duplicada, ofertas, ratings, breadcrumb fictício ou indexação. HTML SSR das perguntas/respostas e links reais; sitemap base continua excluindo LP4, sem submissão Google/Bing. Sem alterações compartilhadas, DNS, SQL/IA paga, anúncios, Home/LP2/LP3.
- R8 gates locais na árvore release: 87/87 Vitest (11 suítes), TypeScript/build; Chromium 131 e fixtures locais, SSR 200, JSON-LD WebPage, canonical/noindex, quatro links canônicos, disclosures teclado, recomendações invalidadas na edição, âncora Custos e menu fechado, zero POST externo, sem erros JS/overflow em 320/390/768/1051/1151/1440. A quebra horizontal encontrada em 1051 foi corrigida pelo breakpoint, sem esconder conteúdo; não medição Core Web Vitals. Identificadores finais e QA público na PR.


- Em cada rodada, registrar base, SHA/PR, gates com evidência, alterações, deployment/aliases ou NO-GO, URL, pendências e contagem. O commit/PR da rodada é evidência de integração; não auto-referenciar SHA dentro do próprio commit. Atualizar o registro com evidências posteriores em rodada seguinte.

## Anexo A — ordem executiva original (referência integral)

**# ORDEM EXECUTIVA — ENCONTRE UM TÉCNICO**

## LP4 — HOME EXPERIMENTAL DE NOVA GERAÇÃO

### 1. Missão principal

**Criar uma nova versão experimental da Home do portal Encontre um Técnico, denominada LP4, acessível em:**

[**https://www.encontreumtecnico.com.br/lp4**](https://www.encontreumtecnico.com.br/lp4)

**Repositório oficial: [https://github.com/hrq16000-a11y/encontreumtecnico.git](https://github.com/hrq16000-a11y/encontreumtecnico.git)**

**A LP4 deverá representar uma evolução significativa de design, experiência, inteligência, descoberta de serviços e conversão.**

**Não criar apenas uma cópia estilizada da Home atual. Desenvolver uma experiência autoral, moderna, funcional e competitiva, aproveitando toda a infraestrutura existente.**

### 2. Isolamento obrigatório

- **Não modificar a Home oficial `/`.**
- **Não modificar `/lp2`.**
- **Não modificar `/lp3`.**
- **Criar rota independente `src/routes/lp4.tsx`.**
- **Concentrar os componentes exclusivos em `src/components/lp4/`.**
- **Isolar estilos, animações e recursos visuais específicos.**
- **Reutilizar serviços, hooks e componentes compartilhados quando isso não provocar regressões.**
- **Não duplicar banco de dados, autenticação, catálogo ou regras comerciais.**
- **Não alterar componentes compartilhados de maneira que afete as demais páginas.**
- **Não transformar automaticamente a LP4 na Home oficial.**
- **Manter a LP4 acessível publicamente para homologação.**

**Inicialmente, utilizar `noindex, follow`, canonical próprio e manter a LP4 fora do sitemap enquanto estiver em desenvolvimento experimental. A indexação definitiva dependerá de autorização posterior.**

### 3. Documentação permanente

**Criar:**

**`docs/LP4_HOME_EXPERIMENTAL.md`**

**Registrar:**

- **Objetivos e arquitetura.**
- **Decisões visuais.**
- **Componentes exclusivos e compartilhados.**
- **Rodadas executadas.**
- **Funcionalidades implementadas.**
- **Pendências.**
- **Evidências de homologação.**
- **Commits e deployments.**
- **Critérios para eventual promoção da LP4 à Home oficial.**

**Consultar previamente o AGENTS.md e os contratos técnicos existentes. Não duplicar documentação desnecessariamente.**

### 4. Posicionamento estratégico

**Transformar a LP4 em uma central inteligente de descoberta, triagem e contratação de serviços técnicos.**

**Combinar três direções:**

- **50% Marketplace premium.**
- **35% Portal AI First.**
- **15% Ecossistema tecnológico e editorial.**

**Referências conceituais:**

- **Airbnb: descoberta contextual e localização.**
- **Perplexity: pesquisa por linguagem natural.**
- **GetNinjas: organização por necessidade de serviço.**
- **Linear: acabamento visual e sofisticação.**
- **Apple: hierarquia, fotografia e clareza.**
- **Awwwards: direção de arte e experiências memoráveis.**

**Não copiar marcas, layouts ou materiais protegidos.**

### 5. Direção de arte e design engineering

**Aplicar as diretrizes existentes no projeto e consultar, quando pertinente:**

- [**https://github.com/emilkowalski/skills**](https://github.com/emilkowalski/skills)
- [**https://www.tasteskill.dev/**](https://www.tasteskill.dev/)
- [**https://transitions.dev/**](https://transitions.dev/)
- [**https://reactbits.dev/**](https://reactbits.dev/)

**Buscar um acabamento visual premium, com identidade própria.**

**Priorizar:**

- **Tipografia expressiva e legível.**
- **Hierarquia visual clara.**
- **Espaçamento consistente.**
- **Fotografias técnicas de alta qualidade.**
- **Ícones Lucide.**
- **Composições assimétricas equilibradas.**
- **Bento grids quando funcionalmente adequados.**
- **Microinterações refinadas.**
- **Animações de entrada discretas.**
- **Transições fluidas.**
- **Feedback visual de ações.**
- **Estados de carregamento elegantes.**
- **Skeletons e estados vazios úteis.**
- **Acessibilidade e reduced-motion.**

**Evitar aparência de template genérico, excesso de gradientes, cartões repetitivos, animações gratuitas e poluição visual.**

### 6. Nova estrutura da LP4

#### Seção 01 — Header inteligente

**Criar navegação compacta, moderna e responsiva.**

**Entradas principais:**

- **Encontrar técnicos.**
- **Especialidades.**
- **Soluções.**
- **Preços.**
- **Guias.**
- **Sou técnico.**
- **Minha conta.**

**Apresentar a localização atual de maneira discreta, editável e transparente.**

#### Seção 02 — Hero de descoberta inteligente

**Headline principal sugerida:**

**Qual problema você precisa resolver?**

**Subheadline:**

**Encontre profissionais na sua região e descubra a melhor forma de atendimento para sua necessidade.**

**Criar um campo central de pesquisa que aceite linguagem natural, serviços e especialidades.**

**Exemplos:**

- **Meu notebook não liga.**
- **Minha internet está lenta.**
- **Preciso instalar câmeras.**
- **Minha impressora não imprime.**
- **Preciso configurar uma rede.**
- **Meu computador está travando.**

**A pesquisa deverá utilizar a taxonomia canônica e os recursos existentes.**

**Implementar sugestões inteligentes, autocomplete, sinônimos e navegação por teclado.**

**Permitir informar ou alterar cidade e estado sem perder o contexto.**

**CTA principal: Encontrar solução.**

**CTA secundário: Não sei qual técnico preciso.**

**Não exigir cadastro antes da descoberta inicial.**

#### Seção 03 — Confiança e transparência

**Apresentar os diferenciais reais do portal:**

- **Negociação direta com o profissional.**
- **Sem leilão de preços.**
- **Cadastro gratuito para técnicos.**
- **Contatos privados e protegidos.**
- **Cobertura conforme disponibilidade informada.**

**Utilizar indicadores reais quando disponíveis.**

**Não inventar avaliações, profissionais online, atendimentos realizados ou notificações de atividade.**

#### Seção 04 — Especialidades

**Criar uma vitrine visual das especialidades ativas do catálogo.**

**Utilizar ícones, fotografias e composições editoriais.**

**Não limitar artificialmente o catálogo às categorias históricas.**

**Cada interação deverá preservar especialidade, localização e origem.**

#### Seção 05 — Problemas frequentes

**Organizar a descoberta por sintomas e necessidades reais.**

**Exemplos:**

- **Notebook não liga.**
- **Computador lento.**
- **Tela quebrada.**
- **Wi-Fi instável.**
- **Impressora offline.**
- **Câmeras sem imagem.**
- **Problemas de configuração.**
- **Instalação de equipamentos.**

**Cada problema poderá conduzir a guias, estimativas fundamentadas, modalidades e profissionais compatíveis.**

#### Seção 06 — Modalidades de atendimento

**Apresentar exclusivamente as modalidades autorizadas:**

1. **Atendimento presencial no endereço do cliente.**
2. **Suporte técnico remoto.**
3. **Coleta, reparo em bancada e entrega de equipamentos.**

**Não oferecer visita do cliente ao endereço particular ou comercial do técnico como modalidade padrão.**

**As recomendações devem considerar a natureza do problema e a disponibilidade real do profissional.**

#### Seção 07 — Profissionais da região

**Criar uma vitrine dinâmica de profissionais compatíveis com a localização e especialidade informadas.**

**Utilizar dados reais do catálogo existente.**

**Apresentar, quando disponíveis e autorizados:**

- **Foto.**
- **Nome público.**
- **Especialidades.**
- **Cidade-base.**
- **Cobertura operacional.**
- **Modalidades oferecidas.**
- **Informações públicas relevantes.**

**Não expor telefone, endereço privado ou informações administrativas.**

**Não apresentar profissionais distantes como locais.**

**Não inventar disponibilidade imediata, certificações ou avaliações.**

#### Seção 08 — Assistente inteligente

**Integrar os recursos de IA existentes para auxiliar na classificação do problema.**

**O assistente deverá:**

- **Interpretar a necessidade.**
- **Sugerir especialidades.**
- **Recomendar modalidades.**
- **Identificar guias relacionados.**
- **Apresentar faixas de preço fundamentadas.**
- **Orientar quando contratar um profissional.**
- **Encaminhar para resultados compatíveis.**

**Reutilizar o AI Gateway existente quando aplicável.**

**Manter alternativa funcional sem IA.**

**Não realizar chamadas automáticas pagas durante o carregamento da página ou a cada caractere digitado.**

#### Seção 09 — Preços e transparência comercial

**Apresentar informações úteis sobre custos de serviços técnicos.**

**Distinguir claramente:**

- **Valor do serviço técnico.**
- **Eventuais custos de deslocamento.**
- **Peças e materiais.**
- **Tarifa de acesso ao contato do profissional.**

**Preservar integralmente as regras comerciais vigentes.**

**Não modificar pagamentos, preços oficiais ou mecanismos de cobrança nesta reformulação.**

#### Seção 10 — Como funciona

**Consolidar a jornada em etapas simples:**

1. **Descreva sua necessidade.**
2. **Informe sua localização.**
3. **Encontre profissionais compatíveis.**
4. **Combine diretamente o atendimento.**

**Evitar repetir explicações institucionais em várias seções.**

#### Seção 11 — Central de conhecimento

**Integrar os conteúdos existentes:**

- **Guias técnicos.**
- **Soluções para problemas.**
- **Páginas de serviços.**
- **Páginas de preços.**
- **Conteúdos preventivos.**
- **Páginas regionais.**

**Criar interligações contextuais úteis para visitantes, buscadores e sistemas de IA.**

**Não gerar conteúdo duplicado apenas para aumentar o volume de páginas.**

#### Seção 12 — Comunidade profissional

**Consolidar todas as chamadas de recrutamento em uma única seção premium.**

**Apresentar os benefícios reais de participar da rede.**

**CTA: Quero fazer parte da rede.**

**Preservar o cadastro gratuito e as regras de habilitação existentes.**

#### Seção 13 — Perguntas frequentes

**Responder objetivamente às principais dúvidas sobre:**

- **Funcionamento do portal.**
- **Contratação.**
- **Tarifas.**
- **Segurança.**
- **Privacidade.**
- **Modalidades.**
- **Cobertura.**
- **Cadastro profissional.**

**Utilizar dados estruturados somente quando aplicáveis e compatíveis com o conteúdo visível.**

#### Seção 14 — Footer

**Criar rodapé institucional organizado, com navegação contextual.**

**Não exibir faixas promocionais de informações de contato, e-mail operacional, endereço privado ou cidade da operação.**

**Não utilizar a marca antiga Ping Soluções como elemento promocional.**

**Preservar informações legalmente obrigatórias.**

### 7. Motor de atendimento contextual

**Todos os CTAs de atendimento deverão utilizar o fluxo canônico existente, quando compatível.**

**Desktop: modal acessível.**

**Mobile: bottom sheet.**

**Preservar:**

- **Página de origem.**
- **Posição de scroll.**
- **Especialidade.**
- **Problema.**
- **Cidade e estado.**
- **Modalidade.**
- **UTM.**
- **Rascunho.**
- **Consentimento.**

**Não perguntar novamente informações já confirmadas.**

**Não criar solicitações fictícias ou simular sucesso de envio.**

### 8. Experiência mobile

**Prioridade absoluta para dispositivos móveis.**

**Homologar em:**

- **390px.**
- **768px.**
- **1440px.**

**Avaliar uma barra inferior exclusiva da LP4:**

- **Início.**
- **Buscar.**
- **Guias.**
- **Pedir ajuda.**
- **Conta.**

**Evitar sobreposição de conteúdo, excesso de elementos fixos e conflito com modais ou teclado virtual.**

### 9. SEO, performance e segurança

**Preparar a LP4 tecnicamente para eventual indexação futura.**

**Garantir:**

- **SSR funcional.**
- **Metadados próprios.**
- **Imagem social exclusiva.**
- **Canonical próprio.**
- **HTML semântico.**
- **Dados estruturados válidos quando aplicáveis.**
- **Acessibilidade.**
- **Contraste.**
- **Navegação por teclado.**
- **Reduced-motion.**
- **Carregamento otimizado de imagens.**
- **Ausência de vazamento de dados privados.**

**Metas de performance:**

- **LCP até 2,5 segundos.**
- **CLS até 0,1.**
- **INP até 200ms, quando mensurável.**

**Não sacrificar funcionalidade ou segurança para atingir métricas artificiais.**

### 10. Plano executivo — 10 rodadas

**Rodada 1: Inspeção dos componentes existentes, documentação e criação da estrutura isolada da LP4.**

**Rodada 2: Direção de arte, identidade visual, header e arquitetura da página.**

**Rodada 3: Hero premium, busca inteligente, autocomplete e localização.**

**Rodada 4: Especialidades, problemas frequentes e modalidades.**

**Rodada 5: Vitrine dinâmica de profissionais e cobertura regional.**

**Rodada 6: Assistente inteligente e triagem contextual.**

**Rodada 7: Funis, modais, bottom sheets e conversão.**

**Rodada 8: Preços, conhecimento, conteúdo editorial e preparação SEO.**

**Rodada 9: Motion design, microinterações, acabamento premium e experiência mobile.**

**Rodada 10: Homologação integrada, correções residuais, documentação e publicação da versão experimental consolidada.**

### 11. Governança de execução

**Executar em micro-rodadas, sem reconstruir o projeto.**

**Priorizar GitHub/Codex para desenvolvimento.**

- **Não executar a fila do Lovable.**
- **Não utilizar Max mode.**
- **Não consumir créditos do Lovable.**
- **Não criar outro Supabase.**
- **Não alterar dados reais.**
- **Não executar migrations sem autorização.**
- **Não modificar DNS.**
- **Não alterar regras comerciais.**
- **Não executar auditorias gerais repetitivas.**
- **Não desativar gates existentes.**
- **Não misturar alterações de outros projetos.**

**Realizar commits pequenos, rastreáveis e reversíveis.**

**Publicar a LP4 progressivamente após rodadas com entregas funcionais relevantes e gates aprovados, preservando a possibilidade de rollback.**

### 12. Relatório obrigatório ao final de cada rodada

**Informar:**

- **Rodada atual.**
- **Rodadas concluídas.**
- **Rodadas restantes.**
- **Melhorias efetivamente implementadas.**
- **Arquivos modificados.**
- **Commit e PR.**
- **Resultado dos gates.**
- **Deployment, quando realizado.**
- **URL de homologação.**
- **Bloqueios e pendências.**
- **Confirmação de preservação da Home, LP2 e LP3.**
- **Próxima ação objetiva.**

**Diferenciar claramente planejamento, implementação, integração, publicação e homologação.**

### 13. Ordem de início

**Inicie imediatamente a Rodada 1/10.**

**Não solicite novamente informações já documentadas no projeto.**

**Preserve a linha de raciocínio entre as rodadas.**

**O objetivo não é simplesmente criar uma landing page bonita, mas desenvolver uma candidata real à futura Home do Encontre um Técnico, com qualidade visual premium, inteligência contextual, funcionalidade comprovada e capacidade de evolução sustentável.**

**Prossiga com excelência.**
## Anexo B — material complementar adotado (síntese operacional na seção 5)

O material original de cinco frentes foi incorporado ao contrato acima em sua totalidade de requisitos funcionais, com as adaptações explícitas para LP4, proteção de contatos, ausência de publicação da Home oficial e ausência de migrações. A conta operacional nominal foi omitida por não ser necessária à documentação pública; nenhuma instrução de envio ou exemplo de payload inseguro é autorização de execução.

## Encerramento executivo — retorno ao portal oficial (29/11/2026)

A LP4 é um mockup funcional de referência, não um programa paralelo de reconstrução. O proprietário determinou encerrar o esforço dedicado e progredir no portal oficial. O checkpoint congelado é R8, PR #564, merge `d6ab649f1a636acd8ae2555872254d288bc17ac3`, release `0362e0a57f7b1d0264ee4ffec601758d9682c60c` (READY `dpl_5UH3qvu5B28jbx5UQWGWgw5dqybz` na verificação da R8). R9 e R10 acima ficam canceladas; o plano histórico não é ordem de execução. Não criar nova rodada de LP4, não promover para `/`, não indexar e não repetir testes exclusivos de acabamento.

Outra frente publicou SEO R22.2 (#565) sobre R7 (alias `9f6dd831f47f6910b4cfbc0425df0186acb59fab` na retomada). A publicação posterior omitiu os 11 blobs R8 mas as preimagens coincidem integralmente com R7. Restaurar somente os blobs R8 já aprovados junto à próxima release funcional segura, sem voltar produção a SHA histórico ou perder SEO/admin concorrente; a documentação deste encerramento prevalece sobre a versão antiga.

Próxima prioridade: funil canônico em todo o portal. Estender a proteção de protocolo pendente já aprovada no piloto a todos os gatilhos reais, sem reconstruir a interface, alterar banco, telefone privado, consentimento ou WhatsApp. Na sequência, tratar problemas comprovados de navegação/conversão, catálogo/perfis e administração em vez de ciclos de mockup. Integração Google Sheets (#555) e QA autenticado (#539/#483) mantêm seus bloqueios e não são presumidos concluídos.
