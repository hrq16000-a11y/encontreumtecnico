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
- **PR #555 é a candidata R3 existente para essa única planilha**: pull server-only por UUID + Apps Script, ainda Draft/desativada. Não criar outra planilha nem uma integração paralela. Na reconciliação de 30/11, sua branch tinha 14 commits exclusivos e 4 commits atrás da main atual; precisa ser reconciliada e revalidada pela própria frente responsável antes de qualquer integração.
- O adaptador `src/lib/assistance-sheets-adapter.server.ts` da main é outra preparação staged metadata-only, sem caller ativo. Não conectá-lo em paralelo à PR #555.
- O dossiê da PR #627 é incluído no campo `message` de `contact_messages`, após `Problema:` e antes do status. O parser de #555 extrai esse trecho para a coluna `Descrição`; a frente responsável deve acrescentar teste sintético de projeção do dossiê e conferir o limite atual de 1.400 caracteres para não truncar os campos estruturados.
- Portanto, **esta candidata ainda não sincroniza a planilha**. A gravação do dossiê ocorre apenas no registro canônico `contact_messages`/painel até #555 ser reconciliada, autorizada e ativada.
- O pedido atual define a planilha privada como destino operacional desejado. Entretanto, a projeção completa inclui dados pessoais (nome, WhatsApp, e-mail e descrição). O contrato H4C exige autorização específica de finalidade/retensão e revisão de privacidade para essa transferência; não presumir prazo de retenção nem ampliar a projeção metadata-only sem essa decisão.
- Próxima etapa: reconciliar #555 sobre a main atual, confirmar o escopo autorizado e retenção, concluir OAuth/identidade de serviço e segredos server-only, instalar lease/lock exclusivo, validar corte temporal e exclusão/reconciliação, e executar piloto sintético idempotente. Nenhuma credencial deve ser enviada pelo chat ou commitada no Git.

## Validação pendente

- CI da branch e testes direcionados de classificação, sanitização, handoff, persistência do dossiê e WhatsApp.
- QA visual e funcional em 390, 768 e 1440 px; teclado, foco, Escape, leitor de tela e `prefers-reduced-motion`.
- Verificar que a modal abre uma única vez, mantém o rascunho, não repete perguntas e apresenta o serviço ativo ou “Outro serviço” quando não houver correspondência segura.
- Validar `/admin/mensagens` com a sessão administrativa autorizada, sem criar lead real durante QA.
- Validar o handoff WhatsApp com dados sintéticos; não alegar envio/recebimento.
- Homologar H4C separadamente, conforme os gates acima.

## Estado desta rodada

- Branch reconciliada com a main atual `c8344859edf6e27661f63677d3e5d66a42970cbb` por merge de dois pais, sem rebase/force-push. Merge commit de conciliação: `ba66814d6b575e950a6340aefd14e144d232f560`.
- O CI deve ser executado novamente no HEAD conciliado; o resultado verde do SHA anterior não substitui a validação do merge head.
- **Código e testes continuam em PR #627; ainda não integrado à main nem publicado em produção.** Não promover enquanto CI, QA e sincronização seletiva com o Production READY não estiverem concluídos. A main diverge da árvore de produção; nunca publicar a main inteira como substituição da release.
