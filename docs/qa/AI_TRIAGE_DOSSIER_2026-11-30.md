# Triagem inteligente com dossiê e handoff direto — 30/11/2026

## Checkpoint e base

- Repositório: `hrq16000-a11y/encontreumtecnico`.
- Branch de implementação: `feat/eut-ai-triage-dossier-20261130`.
- Base de desenvolvimento: main `9fa33f866057affcd84466ed3a308acf17373130`.
- Production READY conhecido antes desta intervenção: `7caa7bda8a4c358661924ff805a4fed772cdcf84` (release V4.1).
- A triagem compacta/WhatsApp H4B da PR #543 e a UX V4.2a da PR #624 já estavam integradas na main. Esta entrega é evolução incremental, não reconstrução da triagem.

## O que foi implementado nesta candidata

1. A entrada da Home passa a funcionar como um prompt de atendimento, com área de texto ampla, exemplo contextual, instrução de privacidade e ação única **Preparar atendimento**.
2. O clique explícito inicia a análise. Não há chamadas por tecla ou por carregamento. Mantém-se o motor existente: classificação local primeiro e gateway server-side somente no caminho ambíguo já existente; nenhum novo fornecedor, biblioteca ou orçamento de IA foi introduzido.
3. A resposta da triagem agora carrega um dossiê estruturado: resumo, equipamento, sintomas, urgência declarada (ou “a combinar”) e próximo passo seguro. O fallback local produz o mesmo contrato sem inventar causa, preço, cobertura ou disponibilidade.
4. O texto encaminhado ao gateway passa por sanitização de e-mail, telefone, CPF, número de cartão, endereço com número e credenciais. O resumo local também usa a versão sanitizada. O relato original permanece no formulário privado para ser revisado e, com consentimento, registrado no portal.
5. A classificação bem-sucedida abre automaticamente o funil canônico `FreeSearchHelp → AssistanceFunnel`, sem tela intermediária de categoria e sem dois CTAs concorrentes.
6. A triagem chega preenchida na etapa final: problema, serviço/categoria, dossiê e região conhecida. A modalidade e a urgência não são presumidas; quando não informadas, ficam como orientação/a combinar.
7. A pessoa ainda informa nome e WhatsApp, pode usar e-mail como alternativa e concede consentimento explícito. A gravação usa a tabela existente `contact_messages`; o painel `/admin/mensagens` continua sendo a caixa canônica. Não é criada uma segunda solicitação em `service_requests`.
8. Somente após a inserção confirmada é apresentado o WhatsApp da equipe com mensagem preparada. O visitante ainda precisa tocar em **Enviar** no WhatsApp; abrir a conversa não comprova entrega.

## O que não foi alterado

- Sem migrations, DDL, RLS, políticas, dados reais ou alterações de banco.
- Sem alteração de preços, cobrança, elegibilidade, modalidades comerciais ou contato privado de técnicos.
- Sem gravação em analytics do texto livre, telefone, endereço, coordenadas ou dossiê.
- Sem mudanças nas LP2, LP3 ou LP4.
- Sem chamadas adicionais de IA por tecla e sem nova dependência paga.

## Google Sheets — destino identificado, sincronização ainda pendente

- `contact_messages` registra a solicitação para o painel administrativo após consentimento e confirmação do insert.
- O destino privado existente foi localizado e conferido somente por metadados/cabeçalhos: **Encontre um Técnico — Registro de atendimentos (integração pendente)**, abas `Solicitações` e `Integração`. A aba `Solicitações` possui 24 cabeçalhos em A:X, incluindo serviço, descrição, urgência, município/UF/bairro, fonte da região, WhatsApp, e-mail, nome, consentimento e status. A aba `Integração` declara que nenhuma solicitação real foi sincronizada. Não foram lidas linhas de pedidos nem alteradas células.
- **PR #555 é a candidata R3 existente para essa única planilha**: pull server-only por UUID + Apps Script, ainda Draft/desativada. Não criar outra planilha nem uma integração paralela. Após a integração da #627, sua branch foi comparada à main `7e1e81fdce40a9aeef54eadc7756dafc3072f7f7`: 14 commits exclusivos e 7 commits atrás. Precisa ser reconciliada e revalidada pela própria frente responsável antes de qualquer integração.
- O adaptador `src/lib/assistance-sheets-adapter.server.ts` da main é outra preparação staged metadata-only, sem caller ativo. Não conectá-lo em paralelo à PR #555.
- O dossiê da PR #627 é incluído no campo `message` de `contact_messages`, após `Problema:` e antes do status. O parser de #555 extrai esse trecho para a coluna `Descrição`; a frente responsável deve acrescentar teste sintético de projeção do dossiê e conferir o limite atual de 1.400 caracteres para não truncar os campos estruturados.
- Portanto, **esta candidata ainda não sincroniza a planilha**. A gravação do dossiê ocorre apenas no registro canônico `contact_messages`/painel até #555 ser reconciliada, autorizada e ativada.
- O pedido atual define a planilha privada como destino operacional desejado. Entretanto, a projeção completa inclui dados pessoais (nome, WhatsApp, e-mail e descrição). O contrato H4C exige autorização específica de finalidade/retensão e revisão de privacidade para essa transferência; não presumir prazo de retenção nem ampliar a projeção metadata-only sem essa decisão.
- Próxima etapa: reconciliar #555 sobre a main atual, confirmar o escopo autorizado e retenção, concluir OAuth/identidade de serviço e segredos server-only, instalar lease/lock exclusivo, validar corte temporal e exclusão/reconciliação, e executar piloto sintético idempotente. Nenhuma credencial deve ser enviada pelo chat ou commitada no Git.

## Validação concluída

- PR #627 integrada à `main` pelo squash commit `7e1e81fdce40a9aeef54eadc7756dafc3072f7f7`.
- **9/9 workflows de validação concluídos com SUCCESS** no HEAD conciliado `5982c0c6b2d166682b2f8680e0d4b1dd43f35e82`, incluindo CI, build/testes, triagem determinística, privacidade, WhatsApp, funil e viewport/teclado.
- Testes automatizados cobrem: dossiê local, urgência explícita, redação de e-mail/telefone/CPF/cartão/endereço/credenciais, handoff sem categoria forçada, etapa final pré-preenchida e inclusão do dossiê em `contact_messages`.
- O fluxo não executou envio real de WhatsApp, nem gravação em planilha ou criação de lead real durante QA.

## Validação manual e publicação pendentes

- QA autenticada em `/admin/mensagens` com conta autorizada, sem inserir lead real.
- Inspeção visual final do Preview da release em 390/768/1440 px, teclado, foco e leitor de tela.
- Homologação e ativação da PR #555 para Google Sheets, com OAuth/identidade server-only, lease/lock exclusivo, corte temporal, idempotência e política de retenção.
- Só depois desses gates, promover a release seletiva e confirmar o novo Production READY.

## Estado desta rodada

- **PR #627 integrada à main**: `7e1e81fdce40a9aeef54eadc7756dafc3072f7f7`.
- **Produção avançou em paralelo para V4.2a**: READY `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`. Esta é a nova base obrigatória para a release seletiva; não usar mais `7caa7bda` como base atual.
- A comparação dos 12 arquivos de runtime/teste alterados pela #627 confirmou que todos são idênticos entre o pai da integração na main (`c89bbd797e6d5e3c073e7d387d01d4f17d1d5ccf`) e o Production READY V4.2a. Isso permite transportar o diff seletivamente sem copiar a main inteira.
- **Ainda não houve deploy da nova triagem em produção.** A main diverge da release; preservar V4.2a e publicar somente o patch validado, após os gates manuais e de Sheets.


## Continuidade — composer premium e resiliência (29/11/2026 BRT)

### Feito / reconciliado
- Main observada `1c5a50f4de573eab16ac9a722f9458922f5eedd1`: #627 e #628 integradas; #635 Motion M1 integrada (13/13 workflows). Não repetir essas entregas. Os blobs do composer e teste Home são idênticos aos do conjunto #630 no início desta rodada.
- Release #630 HEAD `7370d9fd81f90d0265c1046f7395125a98603f7f`, 13 arquivos exclusivos, 13 commits à frente/0 atrás do READY V4.2a, 9/9 workflows SUCCESS. Alias oficial confirmado em `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`. Nenhuma prévia anterior para o HEAD da candidata.
- Tentativa de preview protegido da #630 recusada pela Vercel: HTTP 402, `api-deployments-free-per-day`, limite diário de 100 deployments, retry-after 86400s. Sem deployment novo, alteração de plano, proteção, alias ou conta. #630 documentada; preservar o READY.
- Planilha #555: HEAD `0a3099f1b1ca2615e451f590a00b15c4a09b914a`, 2/2 workflows SUCCESS (10/10 testes R3; 1358/1358 totais, build PASS). Projetor atualizado para o dossiê inteiro no limite canônico. Continua Draft/desativada, OAuth, finalidade/retensão, lease e piloto pendentes. Não confundir CI com sincronização.

### Em andamento — refinamento da entrada oficial, não uma nova release
- Branch `feat/eut-composer-refinement-20261130`, base main acima. Escopo exclusivo: `src/components/problem-assistant.tsx`, `src/lib/home-official.test.tsx` e este documento. Domínio, catálogo, SQL, funil/CRM, preço, LPs e Motion M1 intactos.
- Composer autoral: título por necessidade, exemplos clicáveis que preenchem sem solicitar atendimento e só aparecem quando o relato está vazio (não sobrescrevem rascunho), foco no texto, expansão nativa progressiva com limite/fallback manual, CTA integrado, feedback real de processamento e reduced-motion. Não copiar as referências anexadas, nem criar botões de mídia sem suporte.
- Trava de interação enquanto o dossiê/localidade estiverem sendo preparados; fallback local determinístico também para falha de transporte da função de servidor (sem chamada de IA adicional). Classificação continua limitada ao catálogo ativo no handoff; sem confundir inferência com diagnóstico. Testes sintéticos novos: exemplos/edição/foco sem chamada; fallback com relato “Meu celular travou” abrindo a triagem geral.
- Verificar CI do HEAD exato antes do merge. Não alterar o HEAD #630 em paralelo nem abrir segunda release: ao normalizar quota e concluir gates, conciliar o delta aprovado na própria release existente ou transportar depois do READY então válido.

### Falta / bloqueios
- Preview real da candidata, QA visual 390/768/1440, teclado/toque/reduced-motion, sessão administrativa autorizada e gates H4C. Não criar lead real em QA. Nenhuma confirmação inventada de sincronização, persistência real ou WhatsApp entregue.
- Preservar a planilha privada única #555, com autorização de finalidade/retenção e OAuth de escopo mínimo, segredos server-only, escritor único, corte e piloto sintético. Não ativar enquanto pendente.
- Anexos e voz permanecem opcionais e fora desta rodada até confirmar infraestrutura privada compatível; nenhum botão decorativo. Evoluir modalidade, marca/modelo e fatos inferidos apenas quando evidência e contrato existentes suportarem.
- Publicar uma release seletiva coordenada quando elegível, verificar domínio/READY e registrar SHA/deployment/rollback. Não usar Max ou fila Lovable. 


## Checkpoint compartilhado — release seletiva da triagem após #636 (30/11/2026 BRT)

### Feito e integrado
- **#627 — motor de triagem e dossiê:** integrada à main anteriormente; não reconstruir.
- **#628 — método de motion:** integrado; não repetir.
- **#635 — V4.5-M1 Emil + Reanimate:** integrada à main, mas fora da release seletiva atual.
- **#636 — composer premium/resiliente:** integrada à main em `99fbbe326dbf08a5d0a92224baffacbfadb7b2d1`; 4/4 workflows SUCCESS, 1.351/1.351 testes e build PASS.
- **#637 e #639:** conciliações documentais integradas; o último checkpoint main consultado antes deste registro era `e25c76ceb1e137877e21ee5b5502236b57f28a13`. Sem alteração de runtime ou produção.
- **#638 — V4.5-M2:** frente independente, HEAD `4dc55ed90ec9b0dda0d5596fd50040c919b18ef4`, 13/13 workflows SUCCESS. Ainda requer QA visual real em 390/768/1440, toque, teclado e reduced-motion; permanece fora da #630.

### Em andamento — única release seletiva da triagem
- PR [#630](https://github.com/hrq16000-a11y/encontreumtecnico/pull/630), branch `release/eut-ai-triage-dossier-on-ready-20261130`, sobre Production READY V4.2a `689aaf980e4dfb636696f0859707bf333e62300d`.
- HEAD atual da candidata: `5795891d368677e4c75a00d7c1ba60318672190d`; compare com a base da release: 14 commits à frente, 0 atrás, 13 arquivos próprios. A main divergente não foi promovida.
- O delta #636 foi transportado seletivamente em três arquivos que já pertenciam à candidata: `src/components/problem-assistant.tsx`, `src/lib/home-official.test.tsx` e este checkpoint. A aplicação do patch foi conferida contra os blobs da main; composer e testes coincidem integralmente. Nenhum arquivo M1/M2 ou outro delta da main foi importado.
- **Validação do SHA exato `5795891d368677e4c75a00d7c1ba60318672190d`: 9/9 workflows SUCCESS**, incluindo CI geral (run `46339112322`), triagem determinística, handoff, privacidade, drafts, shell e viewport/teclado. A aprovação automatizada não substitui QA visual/manual e sessão autenticada.

### Publicação — ainda pendente
- **Production atual:** V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`.
- **Rollback preservado:** V4.1 READY `7caa7bda8a4c358661924ff805a4fed772cdcf84`, deployment `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`.
- Nenhum preview Vercel existe para o HEAD `5795891d...`. A última tentativa de preview protegido foi recusada por HTTP 402 `api-deployments-free-per-day`, `retry-after: 86400s`. Não contornar quota nem trocar equipe/plano.
- Faltam preview permitido e QA manual em 390/768/1440, toque, teclado, foco, leitor de tela/reduced-motion e sessão administrativa autorizada em `/admin/mensagens`. Não inserir lead real em QA. Não promover a release antes desses gates.
- **#555 / Google Sheets H4C permanece Draft e desativada.** A candidata #630 não ativa nem chama o adaptador Sheets; solicitações continuam no registro canônico `contact_messages` e o handoff WhatsApp ocorre após insert confirmado. Não declarar sincronização. OAuth mínimo, finalidade/retensão, ACL, segredo server-only, lease durável e piloto sintético permanecem necessários para uma futura ativação independente.

### Próxima ação objetiva
Aguardar a quota de preview normalizar; reconsultar HEAD e Production READY; criar um único preview protegido do SHA exato; concluir QA manual sem PII real; então promover seletivamente a #630, confirmar READY, aliases e rollback. Manter #638 e #555 em suas próprias frentes.


## Atualização de conciliação — substituição M2 #638 → #641 (30/11/2026 BRT)

- **#638 foi encerrada sem merge** para evitar duas candidatas da mesma entrega. Seu trabalho foi preservado e transportado para a PR substituta **#641**; não houve publicação nem perda do delta M2.
- **#641 — V4.5-M2 diretório/perfis:** aberta em Draft, branch `feat/eut-v45-m2-reconciled-20261130`, HEAD consultado `735ec0e69307776a808b2013757b5461c1f3c3ef`, seis arquivos (três runtime: perfil público, cartão de busca e CSS; três documentação/skills). Compare com a main atual `1f06efa43e382633ca2a7b372b4bd9d8278c24bd`: seis commits à frente e um atrás, sendo o commit atrás apenas a atualização documental deste checkpoint. 12 gates específicos SUCCESS; CI geral ainda em execução no snapshot `46339230852`. QA visual real e preview continuam pendentes.
- #641 permanece separada da release de triagem #630. Não importar CSS, cartões ou perfil público para #630.
- **#630 permanece inalterada em runtime:** HEAD `5795891d368677e4c75a00d7c1ba60318672190d`, 9/9 workflows SUCCESS, 14 commits à frente/0 atrás da base V4.2a, 13 arquivos. Sem preview Vercel para esse SHA; publicação segue bloqueada por quota e QA manual.


## Última leitura da frente M2 — PR #641 (30/11/2026 BRT)

- #638 permanece fechada sem merge; a candidata ativa é **#641**, Draft, HEAD `1a1fdb730f1599d0b4cdb4863f6ccbc5bb219f54`, seis arquivos próprios, com runtime restrito a perfil público, cartão de busca e CSS.
- Compare consultado contra a main `1e9210c5f7d846df0c2a3fa1d35df59a5db8d9d2`: 8 commits à frente e 1 atrás (a diferença atrás é o último checkpoint documental desta trilha). 12 gates específicos estão em execução/queued no novo SHA; CI geral pendente. Não declarar aprovação antecipada.
- Preview e QA visual real continuam pendentes por bloqueio de quota Vercel. Não misturar M2 com a candidata #630.


## Homologação parcial — Chromium local isolado (29/11/2026, 23h39 BRT)

### Feito / evidências novas
- Checkout da branch `release/eut-ai-triage-dossier-on-ready-20261130` no SHA exato `5795891d368677e4c75a00d7c1ba60318672190d` (14 à frente/0 atrás do READY, 13 arquivos). CI remoto reconsultado: **9/9 SUCCESS**, sem rerun.
- Vite local com os componentes reais da Home, ProblemAssistant, FreeSearchHelp e AssistanceFunnel; Chromium headless 152 + Playwright, 390/768/1440 × 844, toque em 390/768 e tecla Enter em desktop; catálogo reduzido e Curitiba/PR sintéticos, credenciais desativadas, requisições externas interceptadas. Sem mudança no runtime Git, pacote/lock do projeto ou infraestrutura. O navegador foi disponibilizado apenas no ambiente local de QA.
- **3/3 viewports PASS:** chip “Meu celular travou” preenche e foca o textarea sem iniciar triagem; alternar abas preserva relato; ação explícita abre diretamente o formulário final na mesma rota; revisão do dossiê revela equipamento Celular / smartphone, sintomas de travamento, urgência a combinar e região aproximada Curitiba/PR; confirmação de categoria não é exigida; consentimento desmarcado e Registrar pedido desabilitado sem contato/consentimento; foco contido no diálogo, Escape fecha e retorna ao CTA; fundo inert; reduced-motion sem animação/transição no botão de fechar; sem overflow horizontal. Geometria do diálogo: 390×742,72 (sheet inferior), 576×742,72 (modal central em 768 e 1440), sempre contida na viewport.
- Seis capturas locais do composer e dossiê abertas/inspecionadas (2 por largura; fontes externas bloqueadas). Zero erros JS, zero tentativas de escrita observadas, zero POST de função de servidor neste cenário local determinístico, nenhum envio WhatsApp, credencial real, lead, dado produtivo ou chamada de IA. Não generalizar este cenário para gateway, catálogo real, insert ou confirmação de recebimento.
- Produção reconsultada: V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`. Vercel retornou zero deployments para o HEAD da #630. A quota 402 anterior ainda está dentro do retry-after, sem nova tentativa.

### Em andamento / pendente
- Homologação local parcial agora concluída; **não equivale a preview protegido Vercel, teclado físico, leitor de tela real, QA administrativa autenticada ou persistência em ambiente autorizado**. Manter esses gates abertos. Próxima ação: assim que quota permitir, revalidar HEAD/READY, criar um único preview, repetir smoke essencial na hospedagem, completar QA autorizada do admin e promover somente #630 após GO. Nenhum deploy/merge da release.
- #641 (M2) permanece frente independente Draft, HEAD observado `e6e7149057fa5117f1e0a9f0d79627f9ab9ff3ed`, **13/13 workflows SUCCESS** no SHA observado; preview/QA visual real pendentes conforme a própria PR. Não modificar a branch nem importar M2 na #630.
- #555 continua Draft/desativada, externa à release #630; sem OAuth/gatilho/lease/transferência real. Manter revisão de finalidade, retenção e piloto isolado antes de qualquer ativação. LP2/LP3/LP4 preservadas; zero uso de Lovable/Max nesta rodada.


## Conciliação pós-R3.1/R4.1/R5.1 e V4.5-M3c — 30/11/2026 BRT

### Fonte de verdade consultada
- Main atual: `9793343460777288cd4aa1f318ffaa7c5ce562c9`, merge #658 (V4.5-M3c). A main já contém também #649 (checkpoint M2), #650 (R3.1), #651/#652/#656/#657 (Admin 360), #653 (M3b cobertura), #654 (checkpoint), #655 (R4.1) e #659 (R5.1 preparado).
- Production continua V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`. Rollback V4.1 permanece READY `7caa7bda8a4c358661924ff805a4fed772cdcf84`, deployment `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`.
- A consulta de deployments por branch/HEAD não encontrou preview para #630 (`5795891d368677e4c75a00d7c1ba60318672190d)) nem para #641 (`f58df66835cf7e64d7ea1a52a641b51e311e59cd`). Não foi criado deployment nesta rodada.

### Triagem — concluído no Git, ainda não publicado
- PR #630 permanece aberta, não Draft, HEAD `5795891d368677e4c75a00d7c1ba60318672190d`, 13 arquivos, 14 commits sobre a base V4.2a e **9/9 workflows SUCCESS** no SHA exato. A homologação Chromium local isolada 390/768/1440 (3/3) já está registrada acima; não repetir sem alteração de runtime.
- A quota Vercel continua sendo o bloqueio do preview protegido (HTTP 402 `api-deployments-free-per-day`, `retry-after: 86400s` registrado). Respeitar a janela; não trocar plano/equipe, não criar alias alternativo e não tentar deployments repetidos. A produção permanece no READY conhecido.
- O QA local não comprova gateway/IA hospedado, INSERT real, handoff no navegador hospedado, acessibilidade com leitor de tela real ou sessão administrativa autenticada. Esses gates permanecem pendentes e devem ser feitos uma vez no preview autorizado, sem PII/leads reais.

### Evoluções paralelas já integradas à main — não presumir publicação
- **R3.1 — #650:** detalhes declarados de marca/modelo/erro/contexto, extrator conservador, sem nova chamada de IA. Integrada em `f6fee24f5790d44b9de58afcf1ba3badaa576c95`, CI 7/7 e readback 7/7. Não está na #630; contrato determina conciliar seletivamente depois do GO da primeira release.
- **R4.1 — #655:** ação explícita “Continuar pelo WhatsApp”, INSERT canônico confirmado antes de navegação same-tab, recibo/link manual preservados em falha de navegação e sem INSERT duplicado. Integrada em `11be9d50acd2064cf51acc10307dc4f7af6c8240`, CI 7/7. Não está na #630; manter a sequência de release seletiva após GO da #630.
- **R5.1 — #659:** proposta de tentativa durável por protocolo/receipt, código staged e SQL apenas proposto, sem import/caller/rota ativa. Integrada em `499104c7d969bbf278469273574639b06d2142de`, CI 2/2 e testes PostgreSQL descartáveis aprovados. **Não executar DDL em produção**: faltam autorização expressa, backup restaurável, paridade de schema/roles/grants, concorrência/handler/rate limit/advisors e QA hospedada. Tentativa registrada nunca significa WhatsApp enviado/entregue.
- **#555 — Google Sheets:** HEAD `82a4b5169da69646ef35325fba2d4ed8853e8360`, 2/2 workflows SUCCESS e testes sintéticos; continua Draft/desativada. Não há OAuth Google do runtime, lease durável, autorização final de finalidade/retenção nem piloto real isolado. A fonte continua `contact_messages`; a planilha não está sincronizada.
- **#641 — Motion M2:** HEAD `f58df66835cf7e64d7ea1a52a641b51e311e59cd`, 14/14 workflows SUCCESS, 36/36 testes dirigidos e Chromium local pós-correção 4/4; continua Draft, sem preview hospedado e sem publicação.
- **#653/#658 — descoberta:** cobertura M3b e catálogo pesquisável M3c integrados à main; #658 teve 5/5 workflows e Chromium isolado 4/4. Não estão em produção. #643 M3 editorial permanece em Draft, independente.
- **Admin 360°:** #651/#652/#656/#657 integradas à main com evidências locais/autenticadas isoladas; a release administrativa #619 continua aberta e sem deployment. #595/A1.9 permanece Draft/HOLD por backup externo restaurável e paridade/ACL/storage.

### Próxima sequência sem duplicação
1. Aguardar o fim do retry-after Vercel; reconsultar main, HEAD #630, quota/deployments, READY e rollback. Só então criar **um** preview protegido do SHA exato e concluir QA hospedada/admin autorizada.
2. Após GO, publicar seletivamente #630 sobre a base de produção aprovada, confirmar domínio/aliases/READY e registrar rollback.
3. Reconciliar R3.1 (#650) e R4.1 (#655) sobre o novo READY, validar apenas os deltas afetados e publicar em release seletiva posterior. Manter R5.1 desligada até autorização e seus gates de banco.
4. Tratar #555, #641/#643, #619 e #595 em suas próprias frentes. Não promover a main integralmente; não misturar Sheets, Motion, Admin ou DDL na release #630.

### Estimativa e referência de continuidade
- Para fechar a linha principal triagem + handoff: **3–5 micro-rodadas**, condicionadas à quota e à homologação hospedada. São etapas incrementais, não reconstruções.
- Sheets, Admin 360°/A1.9 e Motion permanecem frentes independentes; não estão incluídas nessa estimativa.
- Código de referência: `EUT-TRIAGEM-20261130-RELEASE-GATE-MAIN-97933434`.


## Atualização de execução — correções de revisão na release #630 (30/11/2026 BRT)

### Estado de código
- Main documental consultada: `1b29a5e2cb0eac833656c6d854bd304f4c017a14`. Nenhum runtime da main foi promovido nesta rodada.
- Candidata seletiva #630: branch `release/eut-ai-triage-dossier-on-ready-20261130`, HEAD `e767252c2cc93ef51a5602a56ccc4db050da8342`, base de produção `689aaf980e4dfb636696f0859707bf333e62300d`.
- Commit `release: corrigir revisão de segurança e robustez da triagem (#630)` altera 11 arquivos da própria candidata, sem abrir PR concorrente ou tocar LP2/LP3/LP4.

### Revisão de código — resolvida no HEAD e767252c
- Sanitizador remove segredos sob rótulos descritivos como “senha de acesso”, antes do gateway de IA.
- Dossiê opcional deixa de invalidar solicitação válida acima de 3.000 caracteres; problema e campos obrigatórios permanecem.
- Revisão final mostra a descrição editada e não exibe o dossiê antigo após alteração.
- Câmera fotográfica deixa de ser identificada como CFTV; segurança/DVR/NVR permanecem explícitos.
- Negação de urgência precede sinais positivos.
- Consultas IBGE nacional/estadual têm deadline de 8s e liberam a jornada/caches após timeout.
- Regressões sintéticas adicionadas para os casos acima e para o helper de deadline. O finding de 1.400 caracteres da projeção Sheets continua tratado separadamente na #555.

### CI e Vercel
- **11/11 workflows SUCCESS** no novo HEAD `e767252c2cc93ef51a5602a56ccc4db050da8342`; CI geral [run 46363958308](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46363958308) concluiu com **1.247 testes em 221 arquivos** e build TanStack Start/Nitro aprovado.
- A mensagem de commit começa com `release:` para satisfazer o ignored-build-step do projeto (que só deixa prosseguir mensagens `release:` ou `[publish]`). O antigo prefixo `release(triage):` não correspondia a essa expressão.
- O último erro HTTP 402 `api-deployments-free-per-day` / `retry-after: 86400s` permanece como bloqueio de quota Hobby. Nenhum preview foi criado para #630; não repetir a tentativa antes da janela.
- Um deployment recente da M2 foi cancelado pelo ignored-build-step com exit code 0; esse cancelamento é distinto do HTTP 402 e não representa falha de runtime.
- Produção preservada: V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d` / `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; rollback V4.1 READY `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`.

### Próxima ação
1. Confirmar CI 11/11 no SHA `e767252c`.
2. Respeitar a quota Vercel; quando liberada, revalidar HEAD/base/READY/rollback e criar um único preview protegido.
3. Executar QA hospedada autorizada, sem lead/PII real; só então publicar seletivamente #630.
4. Depois do GO, reconciliar #650/R3.1 e #655/R4.1 sobre o READY novo. #659/R5.1 continua sem DDL/ativação; #555 Sheets, #641/#643 Motion, #619 Admin e #595 A1.9 permanecem independentes.
- Referência de continuidade: `EUT-TRIAGEM-20261130-SECURITY-ROBUSTNESS-E767252C`.


### Atualização pós-documentação da #630 — 30/11/2026 BRT

- HEAD atual da PR: `888db05d5c8a2fcc809cc042b2d46b8e63791543`. Comparação com o commit de runtime `e767252c2cc93ef51a5602a56ccc4db050da8342`: **somente 1 arquivo documental alterado, 8 linhas adicionadas**, nenhum runtime mudou.
- CI do HEAD atual `888db05d`: **11/11 workflows SUCCESS**, **1.247 testes em 221 arquivos**, build TanStack Start/Nitro concluído. O commit de runtime `e767252c` também permanece com 11/11.
- Para o preview futuro, usar o SHA de runtime `e767252c` (assunto `release:`), não o commit documental posterior `docs(qa):`, pois o ignored-build-step do projeto avalia a mensagem do último commit do deployment.
- Vercel segue sem preview da #630; HTTP 402/retry-after 86400s ainda bloqueia a criação. Production V4.2a READY e rollback V4.1 READY preservados. Sem deploy/merge/SQL produtivo nesta rodada.
- Referência vigente: `EUT-TRIAGEM-20261130-REVIEWFIX-888DB05`.


### Reconciliação paralela confirmada — R3.1/R4.1 e release seletiva #630 — 30/11/2026 BRT

- **PR #650 / R3.1:** merge confirmado em `2026-11-30T04:32:51Z`, merge commit `f6fee24f5790d44b9de58afcf1ba3badaa576c95`; merge commit é ancestral da main atual. Não reimplementar. R3.1 está integrada à main, mas não está na produção V4.2a.
- **PR #655 / R4.1:** merge confirmado em `2026-11-30T04:58:25Z`, merge commit `11be9d50acd2064cf51acc10307dc4f7af6c8240`; merge commit é ancestral da main atual. Não reimplementar. R4.1 está integrada à main, mas não está na produção V4.2a.
- **Candidata seletiva #630:** branch `release/eut-ai-triage-dossier-on-ready-20261130`, HEAD documental `888db05d5c8a2fcc809cc042b2d46b8e63791543`, commit de runtime `e767252c2cc93ef51a5602a56ccc4db050da8342`, baseada na V4.2a `689aaf980e4dfb636696f0859707bf333e62300d`.
- Comparação atual branch #630 vs main: **26 commits exclusivos da candidata e 378 commits exclusivos da main**. É uma release seletiva e divergente; **não fazer merge direto da #630 para main**. Depois da primeira publicação/homologação, transportar somente os deltas R3.1/R4.1 necessários para uma candidata baseada no READY de produção, conciliando os arquivos sobrepostos (`assistance-funnel.tsx`, `assistance-intent.ts`, `assistance-whatsapp.ts`) e adicionando `triage-declared-details.ts` com seus testes.
- **Vercel:** equipe `msolus` confirmada no plano Hobby. A tentativa de deployment M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM` (commit `4dc55ed9`, mensagem `feat(motion):...`) foi cancelada pelo ignored-build-step; isso não é erro de runtime e não é o HTTP 402 de quota. A produção V4.2a `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe` permanece READY. Nenhum preview da #630 existe.
- **Bloqueio independente:** último HTTP 402 conhecido `api-deployments-free-per-day` com `retry-after: 86400s`; não tentar deployment enquanto a janela não expirar. Para #630, solicitar preview pelo commit de runtime `e767252c` (assunto `release:`), não pelo commit documental `888db05d` (assunto `docs(qa):`), para satisfazer o ignored-build-step.
- Próxima sequência: (1) aguardar quota e criar um preview protegido da #630; (2) QA hospedada autorizada, sem lead/PII real; (3) publicar seletivamente a primeira camada #630; (4) preparar uma nova release sobre o READY com R3.1/R4.1 já integradas e validar o handoff completo. #555 permanece Draft/desativada; não ativar Sheets nesta sequência.
- **Main consultada:** `20ff8763a32a744b9d2489dceba7297e507945d0`. Sem alterações de runtime na main nesta atualização.
- Referência: `EUT-TRIAGEM-20261130-MAIN-R3-R4-RELEASE-630`.


### Checkpoint de conciliação após atualizações paralelas — 30/11/2026 03:46 BRT

- **Main atual:** `96cedd3468479d56b23c14c1405aa7dc618d9023`. A comparação desde o checkpoint anterior `20ff8763a32a744b9d2489dceba7297e507945d0` mostra 3 commits, todos documentais (contrato de posicionamento/equidade, checkpoint visual e este dossiê); nenhuma alteração de runtime foi promovida nesse intervalo.
- **PR #630:** HEAD avançou de `888db05d5c8a2fcc809cc042b2d46b8e63791543` para `77c29a2315266c1d1015504041d604a74428c40f`. O único delta é documental: `docs/qa/AI_TRIAGE_DOSSIER_2026-11-30.md` (+5/-3); nenhum arquivo de runtime mudou.
- **CI do HEAD exato #630:** 11/11 workflows SUCCESS, incluindo CI geral, PostgreSQL efêmero, privacidade, triagem determinística, localização, viewport/teclado e handoff. O commit documental não introduziu delta de runtime; não repetir testes locais sem necessidade.
- **Conciliação paralela:** PR #650/R3.1 e #655/R4.1 seguem integradas à main (merge commits `f6fee24f5790d44b9de58afcf1ba3badaa576c95` e `11be9d50acd2064cf51acc10307dc4f7af6c8240`). A release #630 continua isolada sobre Production READY V4.2a `689aaf980e4dfb636696f0859707bf333e62300d`; não fazer merge direto para main.
- **Vercel:** o deployment mais recente do projeto continua sendo o cancelamento M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM` por ignored-build-step, não um deploy da #630. O último Production READY confirmado permanece `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe` / V4.2a; rollback V4.1 `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`. Não há preview da #630.
- **Quota:** respeitar o último HTTP 402 `api-deployments-free-per-day` com `retry-after: 86400s`; ainda não há evidência de janela liberada. Não tentar deployment, alterar plano, trocar equipe, criar projeto alternativo ou contornar o limite. Reconsultar quota/deployments antes de uma única tentativa.
- **Próximo passo:** quando a janela permitir, criar um único preview protegido do runtime SHA `e767252c2cc93ef51a5602a56ccc4db050da8342` (commit com prefixo `release:`), concluir QA hospedada focada sem PII/lead real e publicar seletivamente após GO. Depois do novo READY, transportar os deltas de R3.1/R4.1 para uma nova candidata baseada nesse READY, sem trazer os 378 commits exclusivos da main.
- Referência: `EUT-TRIAGEM-20261130-HEAD-77C29A-READY-QUOTA`.


### Preflight operacional Vercel — #630 — 30/11/2026 03:52 BRT

- Contexto de deploy consultado novamente: equipe `msolus` no plano `hobby`; projeto EUT `prj_VaqJJAu3HfqcsRtUqZmeD8LCOaIy`.
- Consulta Vercel por SHA `e767252c2cc93ef51a5602a56ccc4db050da8342` e por branch `release/eut-ai-triage-dossier-on-ready-20261130`: **zero deployments encontrados**. Portanto, a #630 ainda não tem Preview.
- O deployment M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM` foi cancelado porque o comando `git log -1 --format=%s | grep -Eq "^(release:|\\[publish\\])" && exit 1 || exit 0` retornou exit code 0. É comportamento esperado do ignored-build-step para o commit `feat(motion):`; não é falha de build/runtime e não prova liberação da quota.
- Produção permanece V4.2a READY `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, SHA `689aaf980e4dfb636696f0859707bf333e62300d`, aliases de produção intactos. Rollback V4.1 `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`.
- **Preflight já definido para a única tentativa futura:** criar somente Preview, equipe `msolus`, projeto `prj_VaqJJAu3HfqcsRtUqZmeD8LCOaIy`, fonte GitHub `hrq16000-a11y/encontreumtecnico`, ref `release/eut-ai-triage-dossier-on-ready-20261130`, SHA `e767252c2cc93ef51a5602a56ccc4db050da8342`. Não usar `forceNew=1`, não passar `projectSettings`, não alterar proteção, não atribuir alias e não definir target `production`.
- O último HTTP 402 conhecido `api-deployments-free-per-day` / `retry-after: 86400s` continua sem evidência de expiração. Não executar a chamada enquanto não houver evidência suficiente de janela liberada; não trocar plano/equipe/projeto e não contornar a quota.
- Após o Preview READY: QA hospedada focada em 390/768/1440, teclado/toque/reduced-motion, fluxo triagem → revisão → registro e sessão admin autorizada. Não inserir lead/PII real. Só depois do GO, planejar publicação seletiva sobre a base de produção vigente e confirmar rollback.
- Referência: `EUT-TRIAGEM-20261130-PREFLIGHT-VERCEL-PREVIEW-E767252C`.


### Checkpoint de conciliação — 30/11/2026 14:20 BRT — main 5d766ab

**Snapshot atual da fonte de verdade (não usar os números anteriores deste documento quando divergirem deste bloco):**

- **Main:** `5d766ab575773cce9310aecac6fc2b18f4c46109`. O último commit alterou somente `docs/product/EVOLUCAO_VISUAL_PORTAL_CHECKPOINT_2026-11-29.md`; nenhum runtime da main foi alterado nesse commit.
- **PR #630:** aberta, base `release/eut-prod-baseline-lp2-20261129` / `689aaf980e4dfb636696f0859707bf333e62300d`; HEAD `77c29a2315266c1d1015504041d604a74428c40f`; 17 commits, 17 arquivos alterados, 17 à frente/0 atrás da base de release. CI no HEAD exato: **11/11 SUCCESS**. A comparação com a main atual é divergente (**27 commits exclusivos da candidata / 385 commits exclusivos da main**, 49 caminhos no diff). **Não trocar a base e não fazer merge direto para main.**
- O status GitHub chamado `Vercel Deployments – Mestre das soluções` está SUCCESS e aponta para a página de deploys filtrada; isso **não comprova Preview**. A consulta por SHA/branch não encontrou deployment #630. O projeto Vercel ainda aponta como latest o M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM`, estado CANCELED por ignored-build-step, ref `feat/eut-v45-m2-directory-profile-motion-20261130`, SHA `4dc55ed9`. Esse cancelamento não é build/runtime da #630.
- **Produção preservada:** V4.2a READY `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`, SHA `689aaf980e4dfb636696f0859707bf333e62300d`, aliases oficiais .com/.com.br intactos. Rollback V4.1 READY `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L` / baseline `7caa7bda8a4c358661924ff805a4fed772cdcf84`.
- **R3.1/R4.1/R5.1 conciliadas na main, ainda não na produção:** #650 merge `f6fee24f5790d44b9de58afcf1ba3badaa576c95`; #655 merge `11be9d50acd2064cf51acc10307dc4f7af6c8240`; #659 merge `499104c7d969bbf278469273574639b06d2142de`. Não reconstruir nem afirmar que essas frentes estão publicadas.
- **Demais frentes verificadas, sem misturar nesta release:** #555 Sheets Draft/inativa, CI 2/2; #619 Admin 360 aberta, CI 4/4, sem preview/QA hospedada; #641 Motion M2 Draft, HEAD `f969bbdb321bf45636918a3f4ad309d47b3b1601`, CI 14/14; #643 Guias Draft, HEAD `8d0d9f779fa0e700d7231b73edeb36a5aedec435`, CI 2/2; #664 P2 Draft/empilhada sobre #595, CI 11/11. CI verde não substitui preview/homologação; não integrar estas frentes por conveniência.
- **Quota Vercel:** equipe `msolus` é Hobby. O último HTTP 402 `api-deployments-free-per-day` registrou `retry-after: 86400s` às 03:52 BRT de 30/11; às 14:20 BRT a janela de 24h ainda não expirou. Horário mínimo estimado para reconsultar: após 03:52 BRT de 01/12/2026. Não executar deployment antes disso nem mudar plano/equipe/projeto ou contornar a quota.
- **Ação preparada para após a janela:** reconsultar o estado da quota e os deployments; se liberado, criar **um único Preview protegido**, Git source `hrq16000-a11y/encontreumtecnico`, ref `release/eut-ai-triage-dossier-on-ready-20261130`, SHA de runtime `e767252c2cc93ef51a5602a56ccc4db050da8342` (commit com prefixo `release:`), projeto `prj_VaqJJAu3HfqcsRtUqZmeD8LCOaIy`; não passar target production, alias, `forceNew=1` nem `projectSettings`. A proteção SSO para Preview está ativa no projeto.
- Após Preview READY: QA hospedada 390/768/1440, toque/teclado/foco/reduced-motion, fluxo prompt → dossiê → funil → insert canônico e WhatsApp somente após ACK, mais sessão Admin autorizada em `/admin/mensagens`; sem lead/PII real. Só após GO planejar publicação seletiva e confirmar aliases/rollback.
- **Próximo transporte posterior ao primeiro release:** criar nova candidata sobre o novo Production READY e portar seletivamente R3.1/R4.1/R5.1, reconciliando `assistance-funnel.tsx`, `assistance-intent.ts`, `assistance-whatsapp.ts` e o receipt de handoff. Não trazer os 385 commits exclusivos da main.
- Referência: `EUT-TRIAGEM-20261130-MAIN5D766-QUOTA-WINDOW-630`.


### Atualização de continuidade — EUT-20261130-MAIN91B025-CLIMA665-MOTION641-GUIDES643-P3-666 (30/11/2026, 15:39 BRT)

- Main atual `91b025aea136021bc2a6a531b9db41f8e07d0cec`; #665 foi integrada com alteração isolada de FAQ de climatização (BTUs, unidade externa, acesso seguro, orçamento individual e não leilão). Não foram importados preços de outra operação.
- #630 mantém HEAD `77c29a23`, CI 11/11, base seletiva V4.2a, sem Preview. Não mesclar/retargetear para main.
- #641 M2: HEAD `84777e1d`, CI 14/14, Draft; #643 M3: HEAD `a175b8f7`, CI 2/2, Draft. Ambas apontam para main e têm somente 1 commit posterior da main (#665) fora de seus arquivos. Sem Preview/QA hospedada; manter HOLD.
- #666 P3: HEAD `ca615b8f`, 6/6 checks consultados SUCCESS, Draft empilhada sobre #664; #664 P2 11/11 e #595 migrations permanece HOLD. Sem DDL/cron no Supabase.
- #619 Admin 4/4, ainda sem Preview/QA autenticada; #555 Sheets 2/2, Draft/inativa.
- Produção V4.2a READY `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; rollback V4.1 READY preservado. O deployment M2 `dpl_83AzAokzGmRSbNoV9U76mKgknfKM` foi CANCELED pelo ignored-build-step.
- Quota 402/retry-after 86400s registrada às 03:52 BRT de 30/11; às 15:39 BRT a janela ainda está ativa. Reconsultar após 03:52 BRT de 01/12, sem tentativa antecipada.
- Próxima ação: Preview protegido da #630 somente após quota liberada; QA hospedada e GO; release seletiva; depois transportar R3.1/R4.1/R5.1 sobre o novo READY.
- Referência: `EUT-20261130-MAIN91B025-CLIMA665-MOTION641-GUIDES643-P3-666`.


### Correção de checkpoint — EUT-20261130-MAIN59CD-RECONCILE-DOC-OVERLAP (30/11/2026, 15:39 BRT)

- Main final após a integração #665 e preservação do checkpoint de Motion: `59cd536939031c9dfdaeeb3f6b12601b82fa6b3a`. O arquivo `docs/product/EVOLUCAO_VISUAL_PORTAL_CHECKPOINT_2026-11-29.md` foi restaurado exatamente ao conteúdo do commit-base `77cb5c88` para evitar sobreposição com o diff documental da #641; o checkpoint compartilhado mais recente permanece neste dossiê e no corpo da #630.
- #641 compara contra a main atual em 13 commits à frente/4 atrás; #643 em 5 à frente/4 atrás. Ambos têm `mergeable=true`, mas permanecem Draft/HOLD até Preview protegido e QA hospedada. O diff próprio continua restrito aos arquivos documentados; não rebasear/mesclar às cegas.
- #630 segue `mergeable=true`, HEAD `77c29a2315266c1d1015504041d604a74428c40f`, CI 11/11 SUCCESS e base seletiva V4.2a. A listagem Vercel não apresentou deployment correspondente ao SHA de runtime `e767252c2cc93ef51a5602a56ccc4db050da8342` ou à branch da release. Não há Preview comprovado.
- A produção permanece V4.2a READY; o último deployment conhecido continua sendo o cancelamento M2 por ignored-build-step. A quota 402/86400s continua sem janela expirada às 15:39 BRT; aguardar 03:52 BRT de 01/12 para reconsulta.
- Referência: `EUT-20261130-MAIN59CD-RECONCILE-DOC-OVERLAP`.
