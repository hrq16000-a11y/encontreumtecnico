# AGENTS.md — Encontre um Técnico

## Retomada de contexto — ECOSSISTEMA-AI-CONTEXT-20261223-R2

- Começar pelo [checkpoint local](docs/ai-context/checkpoint.json) e pela próxima fase pertinente do [roadmap existente](roadmap.md); conferir main, PR, CI e produção reais antes de qualquer ação.
- A [norma de continuidade](https://github.com/hrq16000-a11y/ecosistema-servicos-core/blob/main/docs/ai-context/CONTINUIDADE-IA.md) e o [schema do checkpoint](https://github.com/hrq16000-a11y/ecosistema-servicos-core/blob/main/docs/ai-context/checkpoint.schema.json) são canônicos no Core ([PR #9](https://github.com/hrq16000-a11y/ecosistema-servicos-core/pull/9)); não duplicar roadmap, regras nem motor.
- Registrar escopo, agente, SHA, PR, testes, evidências, bloqueios e próximo passo na fila/PR existente. Atualizar checkpoint após mudanças materiais, antes de handoff e ao encerrar; em divergência prevalece evidência atual verificável.
- Transferir apenas contexto mínimo: sem segredos, dados de clientes ou transcrições completas. Métricas de tokens/custo somente oficiais (null se indisponíveis). Nenhuma regra, autorização, proteção ou publicação é alterada por este protocolo.

## Fonte de verdade e governança

- Aplicação TanStack Start em `src/routes/`, interface compartilhada em `src/components/`; repositório oficial GitHub `hrq16000-a11y/encontreumtecnico`, deploy controlado no projeto Vercel `msolus/encontreumtecnico`.
- O backend ativo é o Supabase **dedicado ao Encontre um Técnico**. Não criar outro banco, não migrar para Lovable Cloud e não executar migrations/SQL sem autorização explícita e procedimento auditado.
- Metadados herdados em `.lovable/`, dependências `@lovable.dev/*` e referências históricas não demonstram que Lovable seja o controlador atual da publicação. Preservar integrações ainda referenciadas; não removê-las sem prova de ausência de dependência.
- GitHub é a fonte de código; não usar Lovable ou Max mode para mudanças ordinárias. Preservar histórico publicado; nunca forçar push/rebase de commits públicos.
- `vercel.json` desativa deploy automático por push; publicar somente quando gates aprovados, SHA conferido, rollback disponível e a mudança exigir release.

## Contratos críticos

- A identidade administrativa depende de autorização no servidor, com validação de e-mail e papel; nunca conceder admin por metadados editáveis pelo cliente.
- Pesquisa de técnicos, perfis, localização, funis e painel devem preservar privacidade e autorização no servidor. Telefone privado não pode vazar em SSR, HTML público, sitemap, logs, JSON-LD ou respostas de busca.
- Funil: recolher consentimento e persistir a solicitação conforme contratos antes de qualquer compartilhamento permitido. Não criar leads fictícios em produção e não ativar pagamento/contato pago por alteração incidental.
- A integração de IA existente usa `@lovable.dev/ai-gateway` em funções de servidor. Não colocar chaves no cliente e não excluir o gateway sem substituição e testes completos.
- O catálogo, as rotas SSR, `canonical`, `robots`, `sitemap.xml`, redirecionamentos legítimos e 404 reais devem continuar verificáveis.
- Não alterar DNS, Vercel, banco, WordPress, Supabase, dados, importações, pagamentos, anúncios ou controles administrativos fora do escopo aprovado.

## Preservação e limpeza

- **Não tratar nomes `legacy`, `wordpress`, `lp2-template/original`, `supabase/migrations`, `docs/sql` e backups como provas de obsolescência.** São arquivos de rastreabilidade, reconciliação de titulares, mídias, rotas e recuperação.
- Revisar referências do runtime, testes, workflows, rotas históricas, SEO e plano de restauração antes de remover código ou arquivos. Apagar somente itens com ausência de uso comprovada.
- Uma micro-rodada por tema, mudanças mínimas, CI real; merge e no máximo um deployment quando indispensável. Não desativar nem afrouxar gates para desbloquear fila.
- Diferenciar **teste estático**, **CI aprovado**, **Vercel READY** e **QA HTTP real**. Nenhum deles isoladamente prova paridade funcional completa com o portal anterior.

## Arquitetura e navegação

- Filtros de técnicos em `/tecnicos`, com parâmetros de consulta para especialidade, cidade e região, e links profundos nas categorias.
- Pesquisas analíticas consentidas não devem incluir identidade do visitante; agregações administrativas exigem autorização/RLS.
- Para alterações de integração, consultar `README.md`, documentação de migração e workflows específicos, sempre conferindo a validade temporal dos documentos.
- Para ferramentas abertas de atendimento, CRM, documentos, agenda ou IA, consultar `docs/integrations/open-source-compatibility-2026-11-18.md`; nenhuma integração externa está automaticamente autorizada.

## Adoção visual de referências externas (17/11/2026)

- TasteSkill (https://www.tasteskill.dev/): método de direção de arte, revisão visual e hierarquia; nunca copiar marca, material ou instalar scripts externos sem revisão.
- Transitions.dev (https://transitions.dev/): microtransições CSS em filtros, menus, modais, estados de formulário e feedback; respeitar `prefers-reduced-motion`, foco, teclado, Escape e contraste. Evitar `transition: all`.
- React Bits (https://reactbits.dev/): componentes React isolados da edição gratuita, com revisão da licença MIT + Commons Clause, dependências e custo de renderização; não instalar o catálogo inteiro nem assumir acesso ao Pro.
- RiseClub (https://riseclub.tech/): referência conceitual para comunidade e aprendizagem. Não copiar cursos, artigos, dados de usuários, imagens ou elementos protegidos.
- Prioridades locais: Home, `/tecnicos`, cards/perfis e painel administrativo 390/1440; preservar SSR, LCP, SEO, funis, dados reais e contatos privados.
- Mudanças funcionais: micro-PR isolada com comparação visual e gates existentes. Esta diretriz não autoriza deploy, alteração de DNS, pagamentos, dados, Supabase ou RLS.

## Padrão anti-site genérico — R8/10
- Para trabalho visual autorizado, ler `docs/skills/ANTI_GENERIC_EXPERIENCE.md` antes do código. A diretriz integra TasteSkill, Transitions.dev, React Bits e Emil Kowalski; não substitui as regras específicas deste repositório.

## Design engineering premium — Emil Kowalski (27/11/2026)

- Para qualquer trabalho visual autorizado, ler `docs/skills/EMIL_DESIGN_ENGINEERING.md` antes de editar runtime. Aplicar diagnóstico, direção de arte autoral, decisão de motion por frequência/propósito, performance, reduced motion e QA 390/768/1440; reaproveitar tokens e bibliotecas existentes.
- Referência oficial: https://github.com/emilkowalski/skills. As regras específicas deste repositório permanecem prioritárias. Esta documentação não autoriza execução automática de scripts, instalações, mudanças de código ou deploy.
- Motion vivo e progressivo: aplicar a combinação Emil + [Cinematic Motion / método Reanimate](docs/skills/CINEMATIC_MOTION_SCROLL_EXPERIENCE.md) por jornada, sem copiar referências ou executar ferramentas externas automaticamente; preservar leitura, toque/teclado, reduced-motion, SEO e desempenho.

## Padrão universal de contato e seleção contextual (27/11/2026)

- **Privacidade e identidade:** não publicar faixas decorativas de “Informações de contato” com e-mail operacional, cidade/endereço da operação, nome institucional antigo (Ping Soluções) ou cartões redundantes. Usar a marca própria do projeto e o canal/funil oficial existente. Não substituir a razão social por um nome inventado: aguardar a nova identidade confirmada. Distinguir informação promocional de identificação legal obrigatória, requisitos do comércio, privacidade/LGPD, endereço de cliente/loja autorizado e área geográfica de atendimento/SEO; preservar contratos e dados privados, sem alterar CNPJ, termos, integrações ou dados de terceiros por inferência.
- **Funil contextual em popup:** em CTAs de atendimento, orçamento, suporte, indicação ou cadastro, abrir o fluxo canônico sobre a página de origem (dialog/modal acessível, sheet no mobile quando adequado). Não navegar para uma página de contato como caminho comum. Preservar a rota e posição de scroll e capturar origem/posicionamento, especialidade, problema, objetivo, cidade/UF/bairro, modalidade/urgência apenas quando realmente conhecidos pela rota/ação ou selecionados pelo visitante. Reaproveitar contexto existente; não perguntar novamente nem obrigar a selecionar o que já foi confirmado. Permitir revisar/corrigir antes do envio. Manter link direto existente como fallback SSR/sem JS ou entrada deliberada, sem duplicar funil. Foco inicial e retorno ao gatilho, Escape, scroll interno, acessibilidade/teclado e reduced-motion; não perder rascunho por fechamento acidental.
- **Seleção inteligente universal:** para campos de escolha pesquisáveis (objetivo, especialidade, categoria, município, UF/bairro, serviço/produto, filtros e seletores administrativos compatíveis), permitir digitação + sugestões/autocomplete + seleção; não exigir percorrer catálogos extensos. Preferir componente combobox acessível já existente ou nativo comprovado; busca tolerante a caixa/acentos e sinônimos do catálogo, resultados priorizados e limitados, grupos quando úteis, estados vazio/loading/erro, navegação ↑/↓/Enter/Escape, toque e foco. Escolha automática somente quando correspondência inequívoca e confirmável, sem fingir decisão do visitante; guardar IDs canônicos, texto livre apenas onde permitido, e opção “Outro”/manual. Para escolhas pequenas, priorizar clareza e interação simples; quando compatível, permitir digitar. Preservar validação no servidor, catálogos, permissões, consentimento e contratos de checkout.
- **Contexto e dados:** prioridade = escolha explícita do visitante > contexto inequívoco da página/gatilho > defaults seguros; nunca sobrescrever edição ou inferir cidade/especialidade desconhecida. Origem imutável da abertura, UTM/atribuição sanitizadas; não incluir respostas, endereço, e-mail, telefone, dados privados, tokens ou texto livre em URL, analytics ou logs. Não armazenar ou enviar automaticamente; preservar as regras locais existentes de persistência autorizada, preços, revisão, consentimento e canal oficial.
- **QA/GO:** 390/768/1440 + teclado, reduced-motion, texto longo, lista de 100+ itens, pesquisa com/sem acento, vazio, seleção/auto-preenchimento explícito, edição/retorno, abrir/fechar na origem, contexto de serviço/cidade/problema e quatro intenções aplicáveis; nenhum envio real em QA. Preservar SSR, canonical, sitemap, SEO, LCP, acessibilidade, segurança, regras comerciais e isolamento por marca.
- **Execução:** norma permanente, não implementação estrutural automática. Inventariar os seletores/CTAs existentes, reutilizar a triagem/modal/combobox realmente compatível, integrar em micro-PR própria por projeto na futura rodada dedicada e publicar só com gates locais e confirmação. Não instalar dependências nem rodar agente/fila/Max do Lovable para esta documentação.

## Contrato de evolução do motor de atendimento e CRM (28/11/2026)

- Norma permanente e plano pós-ciclo visual: [docs/CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md](docs/CONTRATO_MOTOR_ATENDIMENTO_E_CRM.md). Regras de cidade/bairro/UF contextual, classificação de modalidade, evidência necessária, persistência privada antes do WhatsApp, Google Sheets/CRM e CTA acessível. Respeitar o perfil local e os contratos vigentes. Registro documental; execução somente após concluir o ciclo visual atual.

## Contrato de SEO, descoberta por IA e inteligência comercial — Rodadas 21–30 (28/11/2026)

- Norma permanente: [docs/CONTRATO_SEO_CONHECIMENTO_IA.md](docs/CONTRATO_SEO_CONHECIMENTO_IA.md). Executar em micro-rodadas, começando por imagens sociais/metadata; depois Schema.org com auditoria, SEO técnico, conhecimento, preços reais, recomendações, simulador, analytics, autoridade temática e consolidação. Respeitar a aderência local, privacidade, dados reais, gates atuais e autorização específica de custos. Documentação não equivale a alteração funcional, merge, deploy, indexação ou recomendação por IA.

## Controle exclusivo de edição e busca local (28/11/2026)
- Nunca editar main simultaneamente no Lovable e no GitHub. Em divergência, proteger ambos os SHAs, reconciliar a branch de sincronização por merge normal, preservar rascunhos escopados, testar e só então sincronizar a prévia. Sem reset/force push.
- Busca primária: serviço/especialidade + Encontrar agora e localidade compacta, visível e corrigível. Preferência explícita > contexto/sessão > IP aproximado > correção manual; GPS como último recurso, automaticamente somente com permissão vigente; nova autorização apenas sob clique e aviso de privacidade. Não presumir endereço, bairro ou cidade por operadora/DDD. Não apresentar perfis distantes como locais; alternativas abertas por escolha.
- Ver contrato e registro: docs/RECONCILIACAO_LOVABLE_BUSCA_LOCAL_2026-11-28.md.


## Regra comercial obrigatória — modalidades e endereço do técnico

O portal permite atendimento presencial no endereço do cliente, suporte remoto e coleta/entrega de equipamentos para reparo em bancada. Exemplo: notebook que não liga pode exigir coleta, reparo e entrega. Não oferecer como padrão visita do cliente ou entrega direta de equipamento no endereço do técnico. A cidade base do técnico serve à cobertura operacional; preservar endereço cadastral privado. Recomendações de modalidade são orientativas, sujeitas à confirmação de cobertura, disponibilidade e avaliação do profissional. Aplicar à triagem, busca, perfis, funis, SEO e comunicações públicas. Esta regra substitui a interpretação anterior de atendimento exclusivamente presencial.

- LP3 (`/lp3`) congelada: preservar `src/components/lp3/`, `src/routes/lp3.tsx` e assets próprios; ver `docs/LP3_HOME_CONGELADA.md`. Somente exceções expressas ou essenciais de segurança/legal.

## LP4 — reformulação visual e de navegação (29/11/2026)

- Contrato permanente: [docs/LP4_HOME_EXPERIMENTAL.md](docs/LP4_HOME_EXPERIMENTAL.md). Direção autoral Console Técnico de Precisão; checkpoint R8 congelado, R9/R10 canceladas como rodadas exclusivas. Preservar `/lp4`, `src/components/lp4/` e mídia própria. Home `/`, LP2 e LP3 congelada preservadas. LP4 pública para homologação após gates, `noindex, follow`, canonical próprio e fora do sitemap; promoção/indexação dependem de nova autorização. Reusar motores canônicos sem dados fictícios ou contato privado. Publicar somente release isolada, não promover main divergente. Frentes WhatsApp e admin demandas são backlog separado pós-LP4, sem integração automática ou mudanças de banco.

## Pilar 1 — descoberta, triagem e funil oficial (29/11/2026)

- Contrato permanente: [docs/CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md](docs/CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md). Reusar catálogo, cobertura declarada, motor de atendimento e CRM; ordenação antes da paginação; contato privado protegido e negociação direta sem leilão.
- Modal oficial somente por ação explícita: em busca vazia apresentar alternativas e CTA contextual, nunca timer que roube foco. Manter isolamento nativo do fundo (`inert`), foco inicial/retorno, Tab/Shift+Tab/Escape, status acessíveis e preferência `prefers-reduced-motion`. Scope visual oficial sem alterações nas LPs congeladas. Validar fluxo crítico 390/768/1440 e registrar limites de QA real versus emulada; não confundir teste automatizado com certificação WCAG.

## Contrato obrigatório — Administração integral e Usuários 360° (29/11/2026)

- Norma canônica: [contrato de usuários unificados e ficha 360°](docs/PLANO-USUARIOS-UNIFICADOS-2026-11-17.md), especialmente o adendo de gestão integral; execução e evidências no [roteiro A1–A12 e B](docs/admin/ROTEIRO_EVOLUCAO_360_2026-11-29.md). Não criar outro cadastro/CRM/painel de acompanhamento.
- **Usuário é a entidade de negócio central**: pessoa cadastrada, identidade Auth (opcional), conta, papel/permissão e perfil operacional são dimensões distintas. Admin, cliente e técnico são papéis; múltiplos papéis autorizados coexistem em um dossiê canônico, sem fusão por semelhança nem duplicação de cadastro. Origem é somente proveniência. Contagens de papéis podem se sobrepor; total de pessoas é distinto por identidade reconciliada.
- O painel principal e a central Usuários devem ser integralmente operacionais: CRUD aplicável, ciclo de vida, vínculos, papéis, permissões, dados cadastrais, busca e ordenação globais antes da paginação, ficha 360°, seleção, ações em lote, exportação/importação autorizadas e histórico/auditoria. Campos protegidos, derivados ou imutáveis não são livremente regraváveis. Excluir definitivamente/anonimizar requer política, análise de dependências e confirmação específica; impedir perda do único admin. Não usar SQL Editor para operações rotineiras.
- Aceite exige operação persistida no backend autorizado, revisão/releitura, resultado individual e em lote verdadeiro, segurança/RLS, concorrência, idempotência, trilha auditável, QA sintética autenticada 390/768/1440 e verificação da release efetiva. Nenhum botão simulado, estatística fictícia ou sucesso sem persistência confirmada. Não remover módulos/rotas antes de paridade comprovada. DDL produtivo continua sujeito à autorização específica, backup recuperável e rollout/rollback aprovados.
- Liberar micro-rodadas pelo GitHub/Codex; não repetir A1.8 aprovada. A1.9 deve distinguir compatibilidade de metadados, backup, paridade integral, autorização, aplicação sequencial e release. Sem Lovable/Max, fila, alteração incidental de LPs, DNS, pagamentos, credenciais ou dados reais.

## Norma universal de localização automática (29/11/2026)
- Contrato obrigatório de todos os projetos e funis do ecossistema: [docs/CONTRATO_UNIVERSAL_LOCALIZACAO_AUTOMATICA.md](docs/CONTRATO_UNIVERSAL_LOCALIZACAO_AUTOMATICA.md).
- Busca local por padrão, IP/geo/rede-operadora quando disponível e confiável, GPS como último recurso com permissão. Localidade única (cidade/UF associadas por IBGE), endereço/bairro detectados e preenchidos automaticamente quando confiáveis; reaproveitar uma única coleta; edição opcional com auto-seleção inequívoca. Nunca presumir endereço/bairro com base em IP, DDD ou operadora, nem contornar permissão. Sem nova integração paga ou mudança de banco não autorizada. LPs históricas congeladas.

## Referências competitivas permanentes — EncontreAqui.pt e Zaask (29/11/2026)

- Contrato: [docs/CONTRATO_REFERENCIAS_COMPETITIVAS.md](docs/CONTRATO_REFERENCIAS_COMPETITIVAS.md). Incorporar o conceito de descoberta, orientação, conversão e confiança; superar as referências com solução autoral, evidência e critérios mensuráveis. Não reproduzir avaliações públicas não homologadas, cobrança de leads ao profissional, subscrição, disputa de menor preço, distribuição indiscriminada de contato, oferta de endereço do técnico ao cliente ou garantia de disponibilidade. Preservar negociação direta, modalidades, tarifas vigentes e a distinção entre indicação/contato e serviço. LP2/LP3/LP4 congeladas. Reaproveitar os motores e contratos locais. Esta norma documental não autoriza implementação, cobrança, fluxo externo, deploy ou fila Lovable.

## Contrato obrigatório — assistência técnica multissetorial, equidade e indicação (29/11/2026)

- Norma canônica: [docs/CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md](docs/CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md). Portal especializado em assistência técnica multissetorial, não marketplace genérico. Cliente não precisa saber o nome técnico; orientação por problema e serviço, negociação direta, sem intermediários da execução, sem taxa/mensalidade/lead/comissão ao prestador; cobrança exclusivamente do cliente pelo marketing, hospedagem e sistema/conveniência, conforme regras vigentes e proteção dos contatos.
- Origem somente proveniência administrativa; importado (inclusive por telefone), manual ou autocadastro têm mesma elegibilidade/rede/ranking e oportunidades. Não privilegiar pioneiro/proveniência; priorizar adequação, localidade/cobertura, modalidade e completude real do perfil entre comparáveis. Preservar Auth e identidade sem inventar vínculos.
- Nova regra permanente de indicação gratuita: cada 3 cadastros novos, reais, persistidos e atribuídos por link válido = 7 dias de destaque regional ao indicador; cada indicado válido = 24 horas uma única vez. Clique sozinho não concede crédito. Backend idempotente, antiabuso, validade temporal e elegibilidade; não mudar as regras antigas no runtime sem migração homologada. Reutilizar central de missões, compartilhar perfil/link rastreável, popup/sheet dispensável no dashboard, progresso confirmado e avaliação genuína voluntária por cliente sem atrelá-la a recompensa, sem avaliações públicas não homologadas. Não criar sistema financeiro/segundo cadastro nem alterar LPs congeladas. Registro != implementação != publicação. Evidência P1 e expansão do catálogo: [registro histórico de valorização](docs/product/CONTRATO_POSICIONAMENTO_INDICACOES_E_VALORIZACAO_2026-11-29.md) e [expansão multissetorial](docs/product/EXPANSAO_CATALOGO_TECNICO_2026-11-29.md).

## Áreas autenticadas — navegação visual (29/11/2026)
- [Contrato de navegação do cliente e prestador](docs/product/NAVEGACAO_PAINEL_CLIENTE_PRESTADOR_2026-11-29.md): menu agrupado desktop, atalhos mobile e área atual identificável, links profundos, foco e retomada de rascunhos. Cliente separa ajuda, histórico e conta; prestador mantém os nove destinos, sem alterar permissões ou benefícios. Mudança visual não cria fluxo paralelo nem transforma navegação em autorização. LPs congeladas usam apresentação legada.

## Coordenação obrigatória entre frentes e chats (29/11/2026)

- Trabalhar como **um único time**, com GitHub como quadro comum e fonte de verdade. Não presumir que estado registrado em um chat é o estado atual. Antes de cada micro-rodada, conferir SHA da `main`, aliases/Production READY, PRs ativas e mudanças concorrentes pertinentes ao escopo. Usar a [fila automática existente #306](https://github.com/hrq16000-a11y/encontreumtecnico/issues/306) e os contratos/PRs como registro compartilhado; não criar outro painel ou duplicar tarefas.
- Reservar escopo pequeno por branch/PR, descrevendo finalidade, arquivos, base e dependências. Frentes independentes podem evoluir em paralelo; alterações sobrepostas devem ser conciliadas pelo diff e pelo contrato, preservando todos os recursos aprovados. Não repetir trabalho já homologado, nem presumir que outra frente concluiu só porque há commit/PR.
- Antes de integrar, revalidar HEAD/base, produção e checks do SHA exato; se a produção/branch avançou, incorporar a novidade comprovada sem sobrescrever, resetar ou forçar histórico. Nunca publicar uma candidata ultrapassada apenas porque seus testes passaram. Não promover main divergente, nem alterar aliases fora da release controlada. Uma publicação coordenada por vez, com rollback saudável, ambiente compatível e QA real.
- Ao terminar ou pausar cada rodada, registrar na PR/doc: entregue, SHA/branch, gates, situação de código/preview/produção, dependências ou bloqueios, arquivos tocados e próximo passo objetivo. Diferenciar claramente planejado, implementado, homologado, integrado e publicado. O estado de uma frente não autoriza concluir, ativar, fechar ou apagar trabalho de outra.
- Preservar LP2/LP3/LP4 congeladas, regras comerciais, dados/privacidade, catálogos, CRM e autorização específica de migrações; sem fila Lovable/Max ou novos gastos. Se uma ferramenta/sessão não permite verificar o estado, declarar o limite e usar os registros compartilhados, sem inventar sincronização.


## Continuidade visual oficial — referência LP4 R8 (29/11/2026)
- **Escopo reforçado pelo proprietário em 30/11/2026:** toda aplicação de direção de arte, microinterações, motion, navegação e acabamento é feita diretamente na Home oficial `/` e nas rotas oficiais de navegação (diretório, perfis, serviços, guias, cobertura/regiões, áreas autenticadas conforme homologação). LP4 R8 é somente referência histórica de qualidade; não é destino de implementação, nem candidata a substituir a Home. LP2, LP3 e LP4 permanecem congeladas, inclusive mídia e componentes dedicados. Qualquer CSS compartilhado deve preservar a experiência congelada. A autorização de publicar é da plataforma oficial, respeitando a release seletiva e os gates vigentes.
- Ler o [checkpoint de evolução visual do portal](docs/product/EVOLUCAO_VISUAL_PORTAL_CHECKPOINT_2026-11-29.md), especialmente o adendo de continuidade visual integrada, antes de cada alteração de Home, shell público, diretório, perfis, páginas editoriais ou áreas autenticadas. Aplicar os princípios e gates da LP4 na superfície oficial autorizada, sem reabrir R9/R10 da LP4, promover/indexar LP4, copiar sua rota ou alterar LP2/LP3/LP4 congeladas. As sete rodadas principais existentes permanecem a fila de execução; conciliar com #306, PRs e contratos, reusar o motor, preservar gates, consentimento, SEO, privacidade e publicação seletiva. Documentação não equivale a implementação ou deploy.

## Continuidade operacional — feito, em andamento e pendente (29/11/2026)

- Regra permanente: antes de cada intervenção, conferir AGENTS.md, documentação/roadmap local, HEAD da branch oficial, PRs/commits/checks e estado de publicação, conciliando as frentes paralelas. Respeitar escopo reservado, particularidades e infraestrutura deste projeto; não misturar dados, código ou credenciais de outros projetos.
- Atualizar o registro de evolução existente ao iniciar, durante mudanças de estado, ao pausar e ao finalizar cada micro-rodada: **feito** (evidências), **em andamento** (frente/responsável quando identificado, base/branch/PR, escopo/arquivos e próxima validação), **pendente** (prioridade e próxima ação), **bloqueado** (causa e pré-requisito). Se não houver registro equivalente, adotar `docs/STATUS_EXECUCAO.md`. Preservar histórico e decisões; não duplicar roadmaps ou criar painéis paralelos.
- Separar planejado, implementado, validado, integrado à branch oficial, sincronizado quando aplicável, publicado e homologado. Registrar SHA/PR, gates e resultados, evidência de produção, rollback seguro, pendências e contagem real de rodadas; não presumir sucesso nem inventar evidência. Ao retomar, usar esse checkpoint e atualizar somente o delta.
- Não repetir auditorias/implementações homologadas, não interromper trabalho alheio nem sobrescrever arquivos de outra frente; reconciliar diffs e contratos antes de merge. Micro-rodadas e QA proporcional; publication gate vigente e host autorizado de cada projeto. Documentação não equivale a release; sem credenciais/PII e sem fila/Max Mode Lovable ou gasto adicional presumido.


## Alinhamento global Cinematic Motion 360° (12/12/2026)

- Diretriz complementar para novas superfícies públicas e redesigns materiais: `docs/skills/CINEMATIC_MOTION_360_ECOSYSTEM_ADOPTION.md`.
- Preservar a precedência dos contratos locais e das skills já existentes (`ANTI_GENERIC_EXPERIENCE`, `EMIL_DESIGN_ENGINEERING` e `CINEMATIC_MOTION_SCROLL_EXPERIENCE`). O documento harmoniza o padrão do ecossistema sem impor a mesma coreografia visual às rotas de busca, diretório, perfis e administração.
- Registro documental apenas; não autoriza migração em massa, alteração de runtime, dependências, banco, funil, configuração ou publicação.
