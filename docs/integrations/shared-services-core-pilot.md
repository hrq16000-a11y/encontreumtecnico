# Piloto de catálogo do núcleo de serviços — R2

Checkpoint: ECOSSISTEMA-SERVICOS-CORE-PILOTO-R2-20261203. Issue #667.

Estado: preparação isolada, sem importação do adaptador por qualquer rota, UI, job ou funil. Nenhum atendimento real é encaminhado. Apenas catálogo sintético e credencial própria, administrada no servidor. Flag explicitamente desligada por padrão; o consumidor futuro deve preservar o fluxo local em todo resultado `local`. Sem envio de texto livre, PII, contatos, localização, ordens ou dados de clientes.

Configuração futura exclusivamente server-side: enabled, origin HTTPS aprovada, credential própria do portal, protectionBypass se necessário. Nenhum valor é incluído no repositório ou exposto via VITE. Antes de ativar: aprovar origem e escopo, provisionar credenciais separadas, verificar a autenticação real, limitar consumo, revisar regras locais e conectar por micro-PR posterior com rollback. Não usar identidade do portal enviada pelo cliente nem autorizar acesso administrativo.

Testes offline do adaptador: desativado, configuração inválida, catálogo correto, identidade divergente, duplicatas, falha de rede e negação de acesso. 7 verificações por portal em Node 24 com transporte simulado. Gates completos da aplicação e integração real estão pendentes: não fazer merge ou deploy antes de aprovação. Nenhuma alteração em banco, preço, domínio, marca, CTA ou regra comercial.

## Revisão local de parâmetros (07/12/2026)

O adaptador `src/lib/shared-triage-review.ts` prepara somente a revisão local
do fluxo existente. Contrato de referência:
[política comum 2026-12-03.2](https://github.com/hrq16000-a11y/ecosistema-servicos-core/blob/f7c640a3b2a8c9adf077b3eb821a141472941598/lib/request-quality.js).

| EUT | Campo comum | Condição |
| --- | --- | --- |
| `service` | `service` | escolha confirmada |
| `problem` | `description` | relato declarado; contatos/credenciais saneados localmente |
| `when` | `urgency` | resposta confirmada; valor genérico não presume urgência |
| modalidade técnica | `modality` | `onsite → presencial`, `pickup_delivery → coleta`, `remote → remoto`, `bench → bancada`; híbrido pede definição antes |
| município canônico + UF e bairro | `city`, `neighborhood` + metadados localizados | só presencial/coleta e após confirmação; remoto/bancada não exigem endereço do cliente |

`direct` e `managed` são modelos de encaminhamento, não modalidades técnicas.
Nenhuma sugestão de IP, padrão de rascunho ou inferência do assistente passa
sem confirmação. Tipos de imóvel, mídia, materiais, agenda, nota e pagamento
não entram nesta micro-etapa; ficam no fluxo do portal, quando aplicáveis.
Não ocorre envio de respostas ao catálogo, contato, pagamento, criação de
pedido nem integração no funil publicado. Aceite seguinte: usar a projeção
na revisão canônica do EUT, preservando consentimento, persistência e
modalidades declaradas, depois de confirmar o primeiro consumo do núcleo.
