# Contrato permanente — posicionamento, valorização do técnico e crescimento por indicação

**Registro histórico da execução P1 e fonte da decisão do titular em 29/11/2026.** A norma canônica consolidada e referenciada em AGENTS.md é [CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md](../CONTRATO_POSICIONAMENTO_EQUIDADE_E_INDICACOES.md). Preservar este registro de origem e o plano P1–P4; em divergência, aplicar a norma consolidada. Aplicável à Home, catálogo, busca, cadastros, perfil público, painel técnico, CRM, conteúdo, SEO, administração e futuras alterações. Esta norma prevalece sobre descrições anteriores incompatíveis; não confundir especificação-alvo com comportamento já homologado em produção.

## 1. Identidade e modelo comercial

- **O Encontre um Técnico é um portal especializado em assistência técnica multissetorial, e não simplesmente mais um marketplace genérico de prestadores.**
- O cliente não precisa conhecer o nome técnico do serviço para encontrar ajuda: pode descrever o problema em linguagem natural; o sistema sugere equipamento, serviço e modalidade, usando o catálogo real e a localização automática, sem obrigar escolha prévia de cidade/UF.
- Livre contratação e negociação direta entre cliente e prestador, sem intermediação da execução, disputa por menor preço, comissão sobre o serviço ou retenção de pagamentos. O portal vende ao cliente marketing, hospedagem, sistema e acesso/serviços próprios conforme condições comerciais vigentes; **não cobra nada do prestador** (cadastro, perfil, indicações e destaque por mérito gratuitos). Manter os valores, condições de acesso a contato privado e consentimentos já estabelecidos; não presumir alteração de tarifa nem publicar telefone privado.
- O foco é valorizar o prestador. Sua divulgação voluntária é a contrapartida de crescimento da rede, não obrigação, mensalidade ou condição de habilitação. Não há comissão monetária por indicação.
- As modalidades são atendimento no endereço do cliente, coleta/reparo/entrega combinada e remoto quando viável; não se encaminha cliente ao endereço residencial do técnico por padrão.

## 2. Igualdade de cadastro e mérito

- Técnico é técnico, independentemente de cadastro individual, manual, importação histórica ou importação por telefone. Não criar classe pública, filtro, selo de procedência, bloqueio ou prioridade pela origem. Preservar trilha de auditoria interna e titularidade legítima; não confundir habilitação por padrão com exposição pública de dados privados, demos, impedimentos reais ou duplicatas.
- Habilitação padrão e elegibilidade pública seguem a regra vigente de cadastro legítimo, telefone válido e controles de segurança, sem aprovação manual adicional por origem. Perfil bem preenchido, especialidades reais, foto, descrição, serviços, cobertura, disponibilidade e evidência de capacidade devem ter peso por mérito, sem penalizar origem. Relevância do serviço e proximidade vêm antes de destaque; aplicar ordenação antes de paginação, com critérios transparentes e estáveis.
- Perfis devem incentivar o titular a complementar e divulgar sua ficha pública, inclusive por redes sociais e WhatsApp. Não mostrar rascunhos como dados persistidos ou alegar certificação, avaliação ou disponibilidade não verificadas.

## 3. Divulgação, avaliação e indicação: canais distintos

1. **Link público do perfil:** canônico e utilizável nas redes sociais, WhatsApp, assinatura e cartão digital; abrir a ficha do próprio técnico, sem telefone privado, IDs de convidados ou tokens de sessão. Permitir copiar e compartilhar. Medir visitas e conversões atribuíveis, com minimização de dados e consentimento aplicável; não declarar rastreamento antes de existir.
2. **Link de indicação do técnico:** reutilizar a rota `/convite/$codigo` e programa existentes. Código exclusivo e opaco, associação confirmada e auditável. A pessoa indicada cadastra-se livremente no portal; não impor convite, verificação adicional por indicação, spam ou compra de destaque.
3. **Avaliação do cliente:** o perfil/link deve estimular quem recebeu atendimento real a enviar feedback sobre o prestador, por mecanismo verificável, com prevenção de duplicidade, abuso e avaliações fictícias. Distinguir avaliação do cadastro por indicação. A nova diretriz autoriza projetar coleta de feedback real; mantém-se sem estrelas/notas públicas automáticas até homologação do tratamento, consentimento, privacidade e moderação. Nunca condicionar o benefício a nota positiva, nem inferir avaliações a partir de cliques.

## 4. Programa de indicação e destaque regional — nova regra-alvo

| Evento elegível | Benefício |
|---|---|
| Cada grupo de 3 novos cadastros de técnicos legítimos, vinculados ao link de indicação do mesmo técnico | 7 dias de destaque regional para o indicador |
| Novo técnico cadastrado via indicação válida | 1 dia de destaque regional para o indicado, uma única vez |

- Clique e visita são métricas de divulgação; **clique sozinho não concede benefício**. Contar novos cadastros legítimos, únicos, com vínculo validado no servidor e consentimento de associação; não contar contas preexistentes, autoindicações, duplicatas, fraudes, registros fictícios nem importações retroativamente atribuídas sem evidência. Não cobrar nem exigir indicação para participar.
- Destacar na região efetivamente atendida, entre profissionais elegíveis para o serviço; não priorizar técnico distante, sem cobertura ou incompatível. Não prometer primeira posição nem trabalho. A visibilidade depende da elegibilidade pública real, sem nenhuma distinção de origem.
- Regra repetível: a cada três novos cadastros válidos um benefício, sem recontar eventos. Proposta de execução técnica: ledger idempotente no servidor, uma janela de 7 dias por lote, períodos cumulativos consecutivos sem perda de dias e um benefício inicial de 1 dia por indicado; iniciar quando o perfil estiver elegível para aparecer; usar horário UTC e mostrar datas locais. Cancelamentos por fraude e correções devem ser auditados, sem dupla premiação. Não recontar benefícios históricos automaticamente. A migração deverá explicitar como preservar os destaques legados e fazer transição sem duplicidade.
- Dashboard: visitas ao link (quando persistidas), novos cadastros vinculados, progresso 0/3, 1/3, 2/3, histórico de lotes, benefício pendente/ativo/expirado e data final real. Ações Copiar, Compartilhar e abrir perfil. Incentivo visual e popup/sheet acessível, dispensável; frequência limitada, sem interromper preenchimento. Painel administrativo com indicadores e trilha de auditoria, sem expor convidados publicamente.
- O modelo de duas indicações com perfil publicado sem expiração, atualmente descrito pelo componente `TechnicianMissions` e SQL histórico, é legado e deverá ser substituído após migração auditada. Até aprovação, mostrar somente o estado legado retornado pelo servidor, sem prometer a nova recompensa como disponível.

## 5. Evolução incremental e critérios de aceite

- P1: registrar contrato no Git e facilitar divulgação real do perfil e convite no painel, reaproveitando consulta de visibilidade existente e share/cópia. Sem SQL e sem alterar LPs, pagamentos ou regras de ranking existentes. Não inventar contagem de cliques ou benefícios.
- P2: verificar read-only o esquema/RPCs reais do Supabase dedicado, regras históricas e privacidade; preparar migração mínima e transição auditada da nova regra, com autorização específica antes de executar SQL. Usar eventos idempotentes, controle de concorrência e expiração; preservar RLS, titularidade, restrições e rollback. Testar 0/1/2/3/6 inscrições, indicação própria, cliques sem inscrição, duplicação, região, prazo/expiração e conta sem perfil elegível em ambiente isolado.
- P3: promover progresso real do novo programa via dashboard e popup, histórico de benefícios e compartilhamento/analytics. Conferir mobile 390/768 e desktop 1440, teclado e leitores de tela; verificar que dados não cruzam sessões. Sem rastrear dados pessoais desnecessários.
- P4: feedback de clientes reais com vínculo e moderação, divulgação social e otimização por perfil completo. QA de ordenação local (origem neutra) e impacto antes de mudar ranking. Validar ligação do catálogo multissetorial à busca por problema.
- Todas as rodadas: GitHub como fonte canônica, zero Max/zero fila Lovable, publicação protegida por gate e sincronização segura do editor somente com READY confirmado. LP2/3/4 congeladas.
