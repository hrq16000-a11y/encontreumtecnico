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
