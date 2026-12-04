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
- **PR #555 é a candidata R3 existente para essa única planilha**: pull server-only por UUID + Apps Script, ainda Draft/desativada. Não criar outra planilha nem integração paralela. HEAD atual `93e6ae9561014650c93e82bf1d09fd0ccd98d6aa`: 18 commits à frente / 0 atrás da main `7c8be4f0`, `mergeable=true`. O parser preserva o último campo acima de 1.400 caracteres e rejeita mensagem canônica acima de 3.000 pontos de código; `crm-sheets-pull.test.ts` inclui as duas regressões. CI atual 3/3 SUCCESS, Supabase Preview SKIPPED. A candidata permanece sem OAuth/trigger/transferência real.
- O adaptador `src/lib/assistance-sheets-adapter.server.ts` da main é outra preparação staged metadata-only, sem caller ativo. Não conectá-lo em paralelo à PR #555.
- O dossiê da PR #627 é incluído no campo `message` de `contact_messages`, após `Problema:` e antes do status. O parser de #555 extrai esse trecho para a coluna `Descrição`. A candidata #555 (`93e6ae95`) agora está sincronizada com a main (18 à frente/0 atrás), CI 3/3 SUCCESS, mas continua Draft e sem integração ativa. A #630 não chama o projetor Sheets; não afirmar sincronização nem considerar a correção publicada. OAuth, finalidade/retensão, ACL e piloto isolado continuam pré-condições.
- Portanto, **esta candidata ainda não sincroniza a planilha**. A gravação do dossiê ocorre apenas no registro canônico `contact_messages`/painel até #555 ser reconciliada, autorizada e ativada.
- O pedido atual define a planilha privada como destino operacional desejado. Entretanto, a projeção completa inclui dados pessoais (nome, WhatsApp, e-mail e descrição). O contrato H4C exige autorização específica de finalidade/retensão e revisão de privacidade para essa transferência; não presumir prazo de retenção nem ampliar a projeção metadata-only sem essa decisão.
- Próxima etapa: reconciliar #555 sobre a main atual, confirmar o escopo autorizado e retenção, concluir OAuth/identidade de serviço e segredos server-only, instalar lease/lock exclusivo, validar corte temporal e exclusão/reconciliação, e executar piloto sintético idempotente. Nenhuma credencial deve ser enviada pelo chat ou commitada no Git.

## Validação concluída

- PR #627 integrada à `main` pelo squash commit `7e1e81fdce40a9aeef54eadc7756dafc3072f7f7`.
- **PR #627:** 9/9 workflows de validação concluídos com SUCCESS no HEAD `5982c0c6b2d166682b2f8680e0d4b1dd43f35e82`, incluindo CI, build/testes, triagem determinística, privacidade, WhatsApp, funil e viewport/teclado.
- **PR #630:** HEAD `77c29a2315266c1d1015504041d604a74428c40f` tem 12 checks SUCCESS e 2 SKIPPED (`Supabase Preview` e `CodeRabbit`); nenhum check falhou. A validação deve ser repetida no HEAD exato que será promovido.
- Testes automatizados cobrem: dossiê local, urgência explícita, redação de e-mail/telefone/CPF/cartão/endereço/credenciais, handoff sem categoria forçada, etapa final pré-preenchida e inclusão do dossiê em `contact_messages`.
- O fluxo não executou envio real de WhatsApp, nem gravação em planilha ou criação de lead real durante QA.

## Validação manual e publicação pendentes

- QA autenticada em `/admin/mensagens` com conta autorizada, sem inserir lead real.
- Inspeção visual final do Preview da release em 390/768/1440 px, teclado, foco e leitor de tela.
- Homologação e ativação da PR #555 para Google Sheets, com OAuth/identidade server-only, lease/lock exclusivo, corte temporal, idempotência e política de retenção.
- **CI completo da PR #630 no HEAD exato que será promovido.** O HEAD consultado `77c29a23` passou 12 checks SUCCESS e 2 SKIPPED (`Supabase Preview`/`CodeRabbit`); qualquer commit posterior exige nova validação. O runtime selecionado para Preview continua sendo `e767252c`, cujo commit subject `release:` evita o ignored-build-step; o HEAD documental não deve substituir o SHA de runtime.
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


## Continuidade — release seletiva e conciliação paralela (30/11/2026 BRT)

### Estado reconciliado
- **Main mais recente consultada:** `cf00254532f914bee75c9e95fcc6e3bef378996b`, commit documental posterior à #637; não representa uma nova release de runtime. Main e produção continuam divergentes (328 commits exclusivos da main e 10 exclusivos da linha de produção no compare consultado). Não promover main integralmente.
- **Produção preservada:** V4.2a READY `689aaf980e4dfb636696f0859707bf333e62300d`, deployment `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`; rollback V4.1 READY `7caa7bda8a4c358661924ff805a4fed772cdcf84`, deployment `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`.
- **#636:** integrada à main em `99fbbe326dbf08a5d0a92224baffacbfadb7b2d1`, 4/4 workflows SUCCESS, 1.351/1.351 testes e build PASS. O patch original da #636 foi aplicado seletivamente aos três arquivos já existentes nesta candidata (#630). A aplicação dos hunks foi conferida contra os arquivos atuais da main: os conteúdos resultantes do composer, teste da Home e documento coincidem integralmente com os blobs da main antes deste adendo.
- **#635 / M1:** continua integrada à main, mas seus oito arquivos próprios não foram importados nesta release seletiva de triagem.
- **#638 / V4.5-M2:** frente independente aberta, HEAD `4dc55ed90ec9b0dda0d5596fd50040c919b18ef4`, seis arquivos próprios e 13 workflows SUCCESS no snapshot consultado. QA visual real 390/768/1440, toque, teclado e reduced-motion continua pendente. Não incorporar M2 nesta candidata; preservar a frente paralela.
- **#637:** atualização documental do roteiro administrativo integrada; não altera runtime nem a publicação da triagem.

### Delta desta release
- Branch da candidata: `release/eut-ai-triage-dossier-on-ready-20261130`.
- HEAD anterior: `7370d9fd81f90d0265c1046f7395125a98603f7f`, com 13 arquivos exclusivos sobre a base Production READY V4.2a.
- Delta #636 transportado somente nos caminhos já pertencentes à candidata: `src/components/problem-assistant.tsx`, `src/lib/home-official.test.tsx` e este documento. Não copiar outros arquivos da main, estilos M1/M2, rotas, banco ou regras comerciais.
- O composer mantém texto livre, exemplos editáveis, preservação de rascunho, foco, expansão progressiva, feedback de processamento, prevenção de submissão duplicada e fallback local determinístico. Não realiza chamada de IA ao selecionar exemplos.

### Publicação e gates
- O HEAD anterior da #630 tinha 9/9 workflows SUCCESS. Este novo commit altera o SHA; os workflows precisam executar novamente e não herda aprovação automaticamente.
- Nenhum Preview Vercel foi encontrado para o HEAD anterior da #630. A última tentativa protegida retornou HTTP 402 `api-deployments-free-per-day`, com `retry-after: 86400s`. Não contornar quota, não mudar plano/equipe, não criar alias alternativo e não promover main divergente.
- Até a nova tentativa de preview permitida, a produção permanece V4.2a. QA manual da candidata em 390/768/1440, toque, teclado, foco, leitor de tela/reduced-motion e sessão administrativa autorizada em `/admin/mensagens` continuam pendentes. Não criar lead real durante QA.
- **Google Sheets H4C / #555 permanece independente, Draft e desativada.** A release #630 não ativa nem chama o adaptador Sheets; o registro canônico continua em `contact_messages` após consentimento e insert confirmado, seguido do handoff voluntário de WhatsApp. Não afirmar sincronização. OAuth mínimo, finalidade/retensão, ACL, segredo server-only, lease durável e piloto sintético isolado continuam exigidos antes de qualquer transferência à planilha.
- O handoff abre WhatsApp com mensagem preparada; somente o usuário pode tocar em Enviar. Abrir a conversa não comprova entrega.

### Próxima ação
1. Aguardar os workflows do novo SHA da #630 e confirmar sucesso integral.
2. Quando a quota Vercel permitir, criar um único preview protegido do SHA exato e executar QA manual focada, sem dados reais.
3. Com os gates visuais e administrativos aprovados, publicar seletivamente a candidata sobre a linha de produção vigente, confirmar o novo READY, aliases e rollback, e atualizar este checkpoint.
4. Continuar #555 em sua própria frente; manter #638 separada até homologação visual e reconciliação documental.


## Correções de revisão da candidata #630 — 30/11/2026 BRT

- **Sanitização de acesso:** rótulos descritivos `senha de acesso`, `senha do login` e `senha do sistema` agora são removidos antes do refinamento opcional por IA, além de `senha`, `password`, `token` e `código de acesso`. A regressão usa somente segredos sintéticos. Este finding de segurança bloqueava a liberação até a correção.
- **Dossiê e pedido:** quando o dossiê orientativo opcional ultrapassa 3.000 caracteres, o construtor omite o bloco opcional e preserva a descrição integral e os campos obrigatórios; só rejeita se a mensagem-base ainda exceder o limite. A tela final mostra a descrição editada e mantém o aviso de que o dossiê original foi descartado.
- **Precisão semântica:** câmera fotográfica recebe rótulo genérico, enquanto câmera de segurança/CFTV, DVR e NVR mantêm identificação explícita; negação de urgência é avaliada antes de sinais positivos.
- **Resiliência regional:** consultas IBGE nacional e estadual passam a ter deadline de 8 segundos. Timeout/rejeição liquida loading e limpa o cache de promessa rejeitada; a triagem pode continuar com a localidade aproximada já disponível, sem deixar o visitante preso à espera da consulta.
- **Validação dirigida adicionada:** casos sintéticos para segredo com rótulo descritivo, câmera fotográfica vs CFTV, urgência negada, dossiê opcional acima de 3.000, revisão do problema editado e helper de deadline.
- **Achados separados:** o limite de 1.400 caracteres no projetor Sheets tem correção e regressão sintética na candidata Draft #555 (HEAD `93e6ae9561014650c93e82bf1d09fd0ccd98d6aa`), agora reconciliada com main e com CI 3/3 SUCCESS, mas ainda não ativada. A #630 não sincroniza Sheets. O gate CI desta release permanece obrigatório no HEAD final, não apenas no SHA anterior.
- **Publicação:** ainda bloqueada pelo retry-after de 24h da quota Vercel Hobby, registrado às 03:52 BRT de 30/11/2026. Às 16:56 BRT de 30/11 a janela ainda estava ativa; reconsultar somente a partir de 03:52 BRT de 01/12/2026. Fazer no máximo uma tentativa de Preview protegido, sem `forceNew`, alias ou target production. O runtime candidato é `e767252c`; preservar V4.2a READY e rollback V4.1.


### CI final do HEAD e767252c — 30/11/2026 BRT
- **11/11 workflows SUCCESS** no SHA `e767252c2cc93ef51a5602a56ccc4db050da8342`.
- CI geral: **1.247 testes aprovados em 221 arquivos**, incluindo `assistance-funnel.test.tsx` (34), `assistance-intent.test.ts` (13), `problem-triage-local.test.ts` (17) e `with-deadline.test.ts` (2); build TanStack Start/Nitro concluído.
- Gates dirigidos de triagem→solicitação, PostgreSQL efêmero, privacidade, busca assistida, viewport/teclado, navegação/rascunho, localização e no-debounce: todos SUCCESS.
- O resultado comprova CI e testes sintéticos deste SHA; não é preview Vercel, QA hospedada, persistência produtiva nem confirmação de WhatsApp enviado/entregue.
- A PR #630 permanece aberta; Vercel Hobby ainda sob retry-after HTTP 402/86400s. Produção V4.2a READY e rollback V4.1 preservados. Nenhum deployment foi criado.

### Revalidação das threads de revisão — 30/11/2026
- Os seis findings de runtime foram verificados no código atual da #630 e estão corrigidos: sanitização de rótulos descritivos de senha antes da IA; revisão final exibe o texto editado; deadline de 8s nos dois lookups IBGE e liquidação do loading em erro/timeout; dossiê opcional omitido se exceder 3.000 chars preservando problema/campos base; câmera fotográfica separada de CFTV; negação de urgência processada antes de sinais positivos. O CI do HEAD `77c29a23` está verde.
- O finding de CI documental foi atualizado para o HEAD atual e exige revalidação se houver novo commit.
- O finding de 1.400 chars pertence exclusivamente ao projetor Sheets da #555. O fix e o teste estão na candidata #555, agora 18 commits à frente/0 atrás da main com CI 3/3 SUCCESS; a PR segue Draft e a integração não está ativa. A #630 não usa Sheets, e o gate de ativação #555 permanece explícito.
- A última consulta de hora local foi 16:56 BRT de 30/11/2026; o retry-after conhecido expira somente às 03:52 BRT de 01/12/2026. Não tentar Preview antes de reconsultar a quota.

### Destino Google Sheets confirmado por metadados — 30/11/2026
- A planilha existente `Encontre um Técnico — Registro de atendimentos (integração pendente)` foi localizada via Drive metadata. É uma planilha Google nativa privada, `shared=false`, com apenas a permissão do proprietário; abas `Solicitações` (26 colunas) e `Integração` (5 colunas), locale `pt_BR`, timezone `Etc/GMT`.
- Leitura limitada a metadados e propriedades das abas; nenhuma célula/linha de cliente foi lida, nenhuma permissão foi alterada e nenhuma célula foi escrita. O ID permanece fora do Git e deve ser configurado apenas em Script Properties privadas pelo proprietário após autorização.
- A existência de uma planilha privada identifica o destino, mas não aprova OAuth, escopos, finalidade/retensão nem transferência de PII. #555 permanece Draft/desativada até todos os gates da README serem aprovados.
