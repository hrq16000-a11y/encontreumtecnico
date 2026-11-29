# Contrato de gestão unificada de técnicos — Encontre um Técnico

**Fonte do requisito:** Henrique Rodrigues, reiterado em 14/11/2026. **Estado:** requisitos consolidados; NÃO declarar CRUD 100% operacional antes da publicação e homologação do backend.

## Regra de negócio central

- Toda pessoa/empresa prestadora importada deve ser tratada pelo painel como **TÉCNICO**. WordPress, Guiafix, cadastro próprio e importação manual são **origens**, não categorias de técnico nem telas concorrentes.
- Administrador pesquisa, adiciona manualmente, importa em lote, edita, corrige, suspende, reativa e exclui de forma auditada pelo próprio painel. Convite por e-mail é opcional para acesso a uma conta, não o mecanismo obrigatório para cadastrar profissional.
- Todo técnico tem identidade administrativa estável, nome original e nome de exibição, histórico de origem, especialidades, categorias, DDD, UF e região, cidades atendidas, contatos privados e histórico de alterações. Campos sem prova devem ficar explicitamente não confirmados, nunca preenchidos com ficção.
- **DDD determina uma região aproximada**, não automaticamente a cidade exata: exemplo 41 → região de Curitiba/PR; 11 → região de São Paulo/SP. Cidade específica só deve ser preenchida se constar na fonte ou for corrigida pelo administrador.
- A diretriz do operador é manter todos os técnicos ativos, exceto os **dois contatos que informou ter suspendido**. Isso é requisito para reconciliação: não aplicar desbloqueio em massa enquanto os IDs e estados desses dois contatos não forem comprovados e preservados.
- O administrador precisa de autonomia completa sobre técnicos, clientes, categorias, serviços, especialidades, regiões, cidades, localidades, conteúdo HTML, SEO e metadados. Exigir autenticação, autorização no servidor, trilha de auditoria, confirmação em operações destrutivas e proteção dos contatos privados.

## Evidência do banco dedicado — leitura em 14/11/2026

| Conjunto | Registros | Interpretação |
| --- | ---: | --- |
| `technicians` | 5 com `status=aprovado` | Contas operacionais existentes, não total de fontes |
| `legacy_review_profiles` | 655 | 385 classificados originalmente como `candidate` e 270 como `employer`; **classificação original ainda precisa ser reconciliada**, sem apagar a proveniência |
| `legacy_public_archive` | 310 | Subconjunto dos 385 candidatos WordPress, não 310 adicionais |
| `eut_legacy_profile_management` | 384 | Sobreposição com os 385 WordPress, não 384 adicionais; inclui 20 registros arquivados |
| Guiafix | 99 nomes públicos | Três capturas com nome e cidade da fonte, sem contatos/DDD comprovados |

Não somar as quatro tabelas WordPress; não alegar 900 técnicos únicos, nem 759 profissionais comercialmente habilitados, até reconciliação dos IDs e contatos. Os 20 exemplos protegidos não podem virar técnicos ativos por inferência. Contatos jamais podem ir para SSR, HTML, log, relatório público ou JSON-LD.

## Interface agora e limites constatados

1. `/admin/tecnicos`: busca unificada pelas três origens com filtros por nome/localidade informada, sem separar a identidade do profissional. As ações existentes de técnico operacional e de acervo WordPress continuam acessíveis, com suas permissões atuais.
2. `/admin` visão geral: identificar explicitamente contas aprovadas versus fichas históricas recuperadas; não apresentar `5` como quantidade absoluta de profissionais.
3. Retirar "Convidar novo técnico ou cliente" da tela principal de gestão de técnicos. Convites para identidade/autenticação permanecem em contas/clientes.
4. A tabela Guiafix atual **não possui os contatos** nem uma associação a `technicians`; uma lista de nomes não equivale a importação operacional.
5. **Atualização da verificação em 14/11:** as RPCs `eut_admin_technician_change` e `eut_admin_technician_archive` já foram encontradas no banco hospedado por consulta somente leitura (assinaturas com `uuid,timestamptz,jsonb,text` e `uuid,timestamptz,text,text`). Isto não prova QA autenticado nem altera autorização para SQL. **Cadastro manual/importação de técnicos sem conta Auth ainda não estão instalados**. A proposta `docs/sql/eut-admin-technician-crud-staging-proposal-20261111.sql` continua sendo código de homologação, não um release.

## Contrato incremental de cadastro e importação sem conta Auth (proposta não instalada)

**Motivo técnico:** `technicians.user_id` é obrigatório e referencia a identidade em `profiles(id)`. Criar conta fictícia em Auth para cada técnico importado seria incorreto. A proposta SQL aditiva introduz `eut_moderation.admin_technician_records`, uma ficha administrativa de técnico sem login, e `eut_moderation.admin_technician_record_contacts` para números privados. Ambos possuem RLS habilitado, sem `SELECT/INSERT/UPDATE/DELETE` concedidos a usuários da aplicação. Não alterar a relação vigente `technicians` → `profiles`.

**RPCs propostas, todas exclusivas para admin com e-mail confirmado e `user_roles`:**

| RPC | Entrada resumida | Efeito no banco e retorno |
| --- | --- | --- |
| `eut_admin_technician_record_save(text,text,timestamptz,jsonb,text)` | origem, ID estável da fonte, versão ou `NULL`, objeto de campos e justificativa | Cria (versão `NULL`), edita (versão exata), reimportação idempotente sem sobrescrever; registra auditoria; retorna `technician_id`, `updated_at`, `created`, `idempotent` |
| `eut_admin_technician_registry_list(text,integer,integer)` | busca, limite 1–100, deslocamento até 100 mil | Página de nomes/DDD/região/IBGE/categorias e últimos 4 dígitos; **nunca** retorna telefone integral |
| `eut_admin_technician_record_archive(uuid,timestamptz,text,text)` | ID, revisão exata, `archive`/`restore` e justificativa | Arquivamento reversível e auditado; restauração recupera `admin_active` anterior do evento de arquivamento, sem ativar contatos privados |

- `origin` = `manual`, `wordpress`, `guiafix` ou `other_import`; é a **origem**, não uma classe de técnico. `source_id` identifica o registro na fonte e não contém telefone/nome privado. Fonte WordPress exige `wordpress_20261108:<wp_post_id>` e consulta `legacy_review_profiles` para aceitar exclusivamente `kind=candidate` e manter os 20 demos inativos.
- `city_ibge_id` pode ser `NULL` quando cidade real não estiver comprovada; `ddd` e `region_approx` são fatos separados. `category_slugs` e `service_slugs` podem estar vazios quando não houver comprovação, mas valores fornecidos devem existir e estar ativos no catálogo.
- `phone_action`: `keep`, `replace` ou `remove`; `replace` só aceita telefone Brasil E.164 e `contact_suspended` explícito. Números bloqueados e duplicados são rejeitados. Um contato já suspenso **não pode ser trocado nem removido para contornar a suspensão**, e a edição de outros campos preserva essa suspensão. **Nenhuma RPC habilita divulgação ou contato pago.**
- Importação pode chamar `record_save` por ID estável em lotes da interface, com idempotência por `origin + source_id`; rollback por transação é demonstrado no fixture. **Importação cria `admin_active=false`, sem ativação em massa**; as duas suspensões alegadas ainda dependem de identificação exata. **Não há ainda uma RPC de importação massiva, vinculação automática ao Auth, deduplicação entre fontes, hard delete nem pipeline validado com 5.000 registros.** Não prometer esses recursos antes de implementados e testados.
- Reversão futura exige apenas desabilitar as novas funções e bloquear leitura/escrita; **não** apagar as duas tabelas, pois conterão dados e auditoria. Para alterações no Supabase hospedado, validar primeiro schema real, cópia de segurança, permissões, funções existentes e casos de rollback, obter autorização específica e executar uma única migração controlada.

## Contrato de aceite para CRUD 100%

- Importação de um CSV/SQL/backup ou outro portal com prévia, deduplicação por ID de origem/telefone privado quando legítimo, processamento em lotes para 5.000+ técnicos, reprocessamento idempotente, relatório de rejeições, sem criar contas Auth artificiais.
- Cadastro manual direto com edição integral de campos, associação opcional a usuário autenticado e status de disponibilidade operacional independente do bloqueio individual de contatos.
- Lista unificada paginada no servidor, com busca por nome, DDD, região, cidade, especialidade, categoria e fonte; sem limite oculto de 5/99.
- Edição, ativação, suspensão e exclusão reversível e permanente por permissões específicas; preservação de pagamentos, solicitações, histórico de titularidade e logs conforme política de retenção.
- CRUD para categorias, serviços, regiões, cidades e metadados/HTML com revisão, validação e auditoria; sem permitir HTML arbitrário e inseguro na publicação.
- Testes de RLS, permissões, concorrência, contato privado, importações de 5.000+ e rollback em **PostgreSQL descartável**; somente depois SQL/RLS auditado e autorizado no projeto hospedado, merge, release e verificação no painel conectado.

**Bloqueio concreto:** esta rodada de código/front-end não dá autorização para executar SQL/RLS no banco hospedado. A publicação do CRUD backend precisa cumprir os gates e a aprovação já solicitada para staging; não converter nomes históricos em perfis comerciais sem contato e identidade reconciliados.

## Atualização normativa — 28/11/2026: gestão de usuários e CRUD 360° inspirado no fluxo WordPress

A referência WordPress é de **funcionalidade e ergonomia**, não de cópia de aparência nem de uma segunda instalação. Esta atualização prevalece sobre as regras históricas de 14/11 que indicavam criação/importação inativa: conforme decisão do proprietário, toda ficha nova administrativa ou importada nasce habilitada (exceto demonstrações), preservando suspensões/arquivamentos existentes e critérios reais de elegibilidade pública. Habilitação administrativa não concede acesso Auth nem publica contato privado.

### Um painel, um fluxo de trabalho

- Uma central `/admin/usuarios` com Todos, Técnicos, Clientes e Administradores; origem WordPress/Guiafix/manual é metadado, não papel. Manter os módulos existentes como editores especializados; não criar outro cadastro ou banco.
- Listagem operacional compacta como referência de navegação: busca global, filtros por papel/situação, paginação no servidor, contador real, ações por linha (visualizar/editar), seleção da página e operações em lote auditadas quando suportadas. Alternativas responsivas de tabela e cartões; 390/768/1440, sem overflow nem alvos inacessíveis.
- Incluir técnico diretamente pelo CRUD existente, sem convite ou conta de login obrigatória. Para conta de cliente/técnico autenticado, distinguir conta Auth, ficha profissional e contato: convite/acesso são etapas próprias. Gestão de administradores protegida; nenhum papel privilegiado por edição comum.
- Abrir editor pela identidade canônica comprovada: `registry:UUID` → editor administrativo e revisão otimista; `account:UUID` → gestão de conta por UUID; `portal:UUID` → editor operacional exato; `wp:kind:ID` → acervo por identidade exata. Uma busca por nome/DDD/telefone NÃO identifica pessoa. `imported:UUID` órfão ou vínculos incoerentes permanecem somente leitura até reconciliação comprovada e operação segura.
- Ações de criar, consultar, atualizar, habilitar/suspender, arquivar/restaurar devem preservar a trilha, idempotência e histórico. Exclusão definitiva somente quando permitida por política e autorização específica; não confundir suspensão, arquivamento e exclusão. Confirmar escrita pela releitura do servidor; mostrar erros recuperáveis, nunca sucesso presumido.
- Contatos completos somente para administrador autorizado, nunca em HTML público, busca pública, analytics, logs ou URLs. Estado da ficha, da conta e da restrição de contato são independentes. Não enfraquecer RLS.

### Micro-rodadas e evidências

1. **Identidade e edição direta:** reaproveitar a PR #479 e o editor auditado existente; registro `registry:UUID` de técnico sem Auth com chave própria confirmada deve oferecer Editar ficha mesmo sem vínculo de importação. O nome só limita a leitura da RPC; a gravação permanece bloqueada até correspondência exata de UUID, origem e revisão. Fechar editor ao mudar filtros/página; após gravação confirmada, reconsultar a lista. Orfãos permanecem somente leitura.
2. **Contas e histórico:** reconciliar a abertura exata de conta/portal/WordPress e retorno à lista, sem correspondência por nome. Reaproveitar #484, #465, #476 e módulos existentes; não presumir que estão publicados.
3. **Operações e escala:** validar criação/edição de clientes e técnicos, contatos, moderação, ações em lote, duplicidades, paginação, ordenação geográfica e escala; instrumentar auditoria e QA autenticado, depois uma release por escopo aprovado.

O documento e os testes de UI com respostas sintéticas não provam CRUD de ponta a ponta no Auth/Supabase oficial. QA deve usar ambiente isolado, casos positivos/negativos, homônimos, UUID incorreto, permissões, concorrência, releitura, rollback e 390/768/1440. Não realizar escrita de teste em produção, aplicar SQL nem liberar privilégios por esta norma. Verificar CI e HEAD; transportar apenas correções aprovadas sobre Production READY atualizado, com rollback e sem merge indiscriminado da main.

### Evidência de implementação — micro-rodada 2.2 (28/11/2026)

A mesma central passa a oferecer abertura individual em diálogo, sem sair da aba, sem colocar nomes/contatos em novos parâmetros de URL e sem reconstruir módulos. Conta Auth: consulta com UUID e filtragem estrita do resultado, sem ações globais/seleção em lote nessa ficha; administradores permanecem somente leitura. Moderação de conta exige confirmação pela releitura. Portal: reutilização da consulta existente `technicians.id`, independente de situação e filtros. Acervo: `source_key=wordpress_20261108` + `kind` + `wp_post_id` com resposta validada, inclusive contratantes e fichas vinculadas explicitamente. O acervo continua uma camada auditada sobre originais imutáveis, não um CRUD de Auth nem publicação automática. Importados órfãos permanecem em consulta.

Ao fechar o diálogo, preservar papel, busca, situação e cursor da listagem e reconsultar o servidor. Nenhum retorno por nome aproximado; ausência ou ambiguidade de identidade não libera edição. A leitura de conta ainda utiliza a RPC de busca existente (primeira página, validação exata); se o ID não aparecer nessa página, falhar com segurança. Não presumir suporte a campos ou operações que ainda não tenham API autorizada. Testar abertura, retorno, filtros, negativas e persistência sintética antes de homologar em Auth isolado; documentação e CI não substituem essa homologação.

### Consolidação incremental sobre Production READY — 29/11/2026

- Base efetivamente publicada: `af94f505c3671d46cf4e17caeef76375357810cd` (`dpl_CcQp1HTzbcHPiGEpSkB71YsLhYoA`), incluindo a busca local e a triagem contextual. Fonte da gestão individual: PR #479, HEAD `107425697fd6a83cbb1d7768d780289cc3e4e9f8`, com 5/5 workflows existentes concluídos com sucesso, incluindo operações autenticadas isoladas. Não substituir a main nem a produção por branch antiga.
- Transportar apenas os 13 arquivos da #479, conciliando as diferenças comprovadas: tabela/cartões, ficha rápida e recuperação de última página de #448/#461/#474 no gerenciador de contas; preservação do thenable já corrigido; teste de localidade e atualização após gravação exclusivo do READY. O módulo detalhado de técnicos permanece acessível pelo link existente e pela navegação administrativa; o diálogo individual elimina a antiga passagem para a lista de todas as contas quando se seleciona uma pessoa.
- Seis rodadas de consolidação: (1) ficha individual e persistência por identidade exata, (2) cadastro completo de técnico/cliente, (3) busca/filtros/ordenação/paginação, (4) seleção e ações em massa auditadas, (5) ficha 360°/permissões/histórico, (6) homologação integrada e publicação. A primeira não implica conclusão das demais.
- Candidato deve obter gates próprios no SHA transportado; o CI aprovado da fonte não substitui os do candidato. Sem SQL, alterações de dados, RLS, segredos ou Lovable. QA de escrita somente em ambiente isolado; homologação visual autenticada 390/768/1440 e publicação controlada continuam efetivamente pendentes até evidência de execução. Preservar READY e rollback.

### Rodada 2/6 — abertura e confirmação de cadastro na central (29/11/2026)

- A partir da candidata #516 (rodada 1 aprovada no CI), a central oferece **Adicionar técnico** em Todos/Técnicos e **Convidar cliente** em Todos/Clientes, sem criar um segundo CRUD. Nenhuma ação de criação de administradores. Modal responsivo, teclado/foco de retorno e manutenção da aba/filtros; reconsulta após cadastro técnico confirmado.
- Cadastro técnico direto: usar `AdminTechnicianRecordEditor` e o contrato existente `eut_admin_technician_record_save` (nenhum Auth artificial). Consultar `eut_admin_technician_registry_list` com limite 1 somente ao abrir o formulário; em falha, bloquear escrita e oferecer nova leitura. Chave `manual:` aleatória por formulário, mantida durante as tentativas. Reutilizar validações, auditoria, telefone privado, cidade IBGE e releitura exata do editor. O cadastro novo manual ou importado legítimo inicia habilitado, sem modificar suspensões/arquivamentos existentes ou demonstrações; reaproveitamento pontual da PR #493.
- Clientes: inspeção somente de metadados das funções públicas no Supabase EUT confirmou que não existe RPC de criação administrativa direta de conta/ficha de cliente. O contrato vigente é `eut_admin_member_invite_action` + `eut_admin_member_invites_snapshot` e aceitação pelo próprio titular autenticado com e-mail confirmado. Interface oferece convite restrito ao papel cliente, filtra lista por papel, não envia e-mail automaticamente e não declara criação de conta. Após emissão, conferir convite pendente por ID e papel na releitura; em resultado incerto, não oferecer mensagem nem repetir gravação automaticamente. Contas e papéis protegidos permanecem como estão.
- Pendência estrutural: eventual cadastro de cliente sem Auth exige definição explícita de entidade/identidade, contrato transacional, RLS, prevenção de duplicidade, privacidade, auditoria e aprovação separada de migração. Não improvisar conta Auth, inserir diretamente em tabelas ou usar chave privilegiada no navegador. A inclusão de convite é funcional, mas não equivale a CRUD direto de cliente.
- QA sintética: abertura técnica com retorno, bloqueio quando consulta falha, escopo por aba, papel cliente fixo, confirmação de convite por ID, negativa de releitura inconsistente e proteção de admins/demonstrações. Não escrever no Supabase oficial para testes. O READY observado no início da rodada avançou para `5a91b57a72434e5a3bb2508a9354d641e8acb4aa`; manter a candidata incremental e reconciliar as novas diferenças de produção antes da única publicação final. Sem Lovable, SQL de escrita, migration, RLS, dados reais ou deploy.

### Rodada 3/6 — busca, filtros e paginação administrativa (29/11/2026)

- Central unificada: busca explícita (nome, ID, telefone, e-mail, município/região onde o índice do servidor permite), filtro de situação, papel pela aba, limpar filtros sem trocar aba, busca aplicada visível, atualização de lista e tamanhos 20/30/50/100 (30 por padrão). O contador usa o total retornado pelo servidor, não a quantidade carregada no navegador. A localidade é exibida somente quando retornada pelo servidor; município/UF, localidade declarada e região de referência são distintos, sem inferir cidade por DDD.
- O contrato ativo `eut_admin_users_unified_360` foi confirmado por leitura exclusiva de metadados: `_search, _state, _role, _limit, _after_name, _after_key`; limite 1–100, busca até 80 caracteres, ordenação global no servidor por nome minúsculo e chave única (A–Z); cada cursor corresponde à última chave da página anterior. Não há parâmetro de ordenação alternativa, filtro geográfico independente nem normalização de acentos neste contrato. Não simular ordenação global com ordenação da página, varredura integral, coleta indiscriminada, alteração de banco ou parâmetros inexistentes. Ordenações adicionais e filtros compostos dependem de futura API aprovada.
- Navegação por cursor: primeira/anterior/próxima, reinício do cursor ao aplicar busca, situação ou tamanho, preservação durante retorno de editor e atualização, recuperação da primeira página se a página anteriormente válida ficar vazia. Ignorar respostas obsoletas, rejeitar cursores incompatíveis/repetidos, limpar ações de páginas antigas durante consulta e não rebaixar silenciosamente erro de autorização para outra fonte. Total pode mudar em consultas sucessivas; não prometer salto para página arbitrária.
- Administradores: consulta exclusiva de papéis reais com RLS vigente, tamanho configurável (20 padrão), ordenação por data de criação ascendente/descendente com desempate por UUID, paginação no servidor. Sem criação, mudança de privilégio ou pesquisa que misture administradores com importados/históricos.
- Testes direcionados: cursor e filtros na RPC, voltar e limpar, descarte de resposta atrasada, cursor inválido, recuperação de página vazia e ordem cronológica na consulta de administradores. Preservar editores e convites das rodadas 1–2. Sem alterar busca pública, Supabase, Lovable, migrations, produção ou dados. Homologação visual e publicação seguem na rodada 6 após reconciliação do READY.

### Rodada 4/6 — seleção e ações administrativas em massa (29/11/2026)

- A seleção e os comandos em lote já existiam nos módulos especializados; foram preservados e endurecidos, sem criar um segundo CRUD. No diretório técnico, a seleção permanece limitada à página carregada (até 18 fichas), limpa ao mudar página/filtros e exclui demonstrações. As ações compatíveis são calculadas por identidade/origem e estado real; fichas sem contrato compatível são ignoradas.
- Importação de WordPress/Guiafix só é considerada confirmada quando a RPC retorna criação nova (`created=true`, `idempotent=false`), UUID válido, `updated_at` válido e `admin_active=true`. Resposta idempotente sem estado não é tratada como criação confirmada. A importação não substitui telefone, não altera bloqueios de contato e não cria conta Auth.
- Arquivamento/restauração do registro administrativo valida `technician_id`, `archived` e `admin_active` com o validador canônico já existente; restauração preserva o estado anterior e não ativa contato privado. Ações no perfil do portal validam ID, nome e transição de status pelo validador de moderação existente. Fichas WordPress históricas exigem `updated=1`, ação exata e `published=false`.
- Cada registro recebe RPC e justificativa próprios; processamento sequencial admite êxito parcial. Respostas divergentes, falhas de transporte ou confirmação incompleta são classificadas como **não confirmadas**, a lista é atualizada e nenhuma operação é reenviada automaticamente. A confirmação inicial é explícita e informa os registros incompatíveis que serão ignorados.
- A gestão de contas mantém o mecanismo próprio de seleção/banimento/desbanimento, exclui administradores e relê cada conta por UUID para confirmar o estado. A gestão histórica mantém o limite e os contratos específicos da sua RPC. Não misturar ações de conta, perfil profissional e acervo WordPress.
- Não foi criada edição textual massiva, exportação nem uma RPC transacional de lote; essas funções não fazem parte dos contratos confirmados nesta rodada e permanecem pendentes de desenho/validação próprios. Nenhuma migration, SQL/RLS, escrita de dados reais, mudança comercial, Lovable, merge ou deploy.

**Evidência da implementação:** `src/components/admin-technician-unified-directory.tsx`, `src/lib/admin-technician-bulk-confirmation.ts` e `src/lib/admin-technician-bulk-confirmation.test.ts`. A suíte valida respostas incompletas/divergentes e a ligação dos quatro caminhos de escrita aos validadores exatos.
### Rodada 5/6 — ficha 360°, permissões e histórico administrativo (29/11/2026)

- A aba Histórico da ficha 360° deixou de ser apenas um placeholder: consulta a tabela `eut_admin_management_log` por identidades exatas vinculadas (registro administrativo, perfil do portal e chave WordPress `wordpress_20261108:<wp_post_id>`), ordena por data/ID e limita a 20 eventos mais recentes. Não há busca por nome.
- A consulta é estritamente de leitura e seleciona somente `id`, `actor_id`, `action`, `reason` e `created_at`; não carrega `before_state`, `after_state`, telefone, e-mail, endereço ou payload privado. O contrato SQL da tabela define RLS de SELECT somente para sessão autenticada com papel `admin`, e revoga INSERT/UPDATE/DELETE dos clientes.
- A interface identifica origem, ação, data e responsável de forma abreviada. Justificativas históricas são sanitizadas para ocultar telefone, e-mail e links. Erro de permissão/conexão não é apresentado como histórico vazio; existe tentativa manual de recarga. Demonstrações não consultam auditoria.
- A linha do tempo é explicitamente parcial: mostra somente eventos gravados em `eut_admin_management_log`. Solicitações e interações de atendimento não foram integradas e não são presumidas ausentes quando não aparecem nesta tabela.
- Campos estruturados de equipamento, transporte, períodos de atendimento, ETA, km e tarifas continuam bloqueados para expansão administrativa nesta rodada: `docs/sql/eut-technician-operations-contract-proposal-20261120.sql` inicia com **PROPOSTA NÃO APLICADA**. Não foi chamada RPC de operações nem alterado o banco. Portfólio ampliado e cofre documental continuam pendentes conforme `docs/product/PERFIL_TECNICO_RICO_CONTRATO_2026-11-20.md`.
- Nenhuma mudança de RLS, migration, SQL, dados reais, permissões, conta, contato privado ou regra comercial. A implementação adiciona apenas consulta de auditoria já contratada e apresentação segura na ficha 360°.

## Adendo — roteiro evolutivo 360° de 29/11/2026

A publicação administrativa #516 consolidou o ciclo anterior de seis rodadas. O novo ciclo funcional de 12 rodadas e o material complementar de reformulação visual encaminhado pelo proprietário estão consolidados no [Roteiro evolutivo 360°](ROTEIRO_EVOLUCAO_360_2026-11-29.md). O roteiro complementa este contrato; primeiro concluir/homologar/publicar o CRUD funcional (Fase A), depois evoluir o layout e a experiência administrativa (Fase B). Não antecipar alterações visuais, SQL, RLS ou pagamentos por este adendo. A publicação da documentação não comprova execução das funcionalidades planejadas.
