# Política de crawlers — Encontre um Técnico

**Data:** 29/11/2026  
**Escopo:** domínio público `www.encontreumtecnico.com.br`  
**Estado:** auditoria e proposta documentadas; a política de treinamento ainda não foi alterada.

## Estado observado em Production

O `/robots.txt` atual permite explicitamente Googlebot e Bingbot e termina com `User-agent: * / Allow: /`. Portanto, crawlers não citados individualmente também recebem permissão geral, inclusive os agentes de treinamento abaixo. O sitemap oficial está declarado no próprio arquivo.

## Agentes e finalidades documentadas pelos provedores

| Provedor | Busca / descoberta | Busca por solicitação do usuário | Treinamento / uso não relacionado à busca |
|---|---|---|---|
| OpenAI | `OAI-SearchBot` | `ChatGPT-User` | `GPTBot` |
| Google | `Googlebot` | — | `Google-Extended` (treinamento e grounding fora de Search) |
| Anthropic | `Claude-SearchBot` | `Claude-User` | `ClaudeBot` |
| Perplexity | `PerplexityBot` | `Perplexity-User` | A documentação declara que esses dois agentes não são usados para treinamento de modelos-base |
| Apple | `Applebot` | — | `Applebot-Extended` |

## O que os controles realmente fazem

- OpenAI: permitir `OAI-SearchBot` favorece a elegibilidade para resultados de busca no ChatGPT; `GPTBot` é separado e controla coleta potencial para treinamento. `ChatGPT-User` é acionado por solicitações e não é o agente de busca automática.
- Google: `Google-Extended` controla treinamento e grounding em produtos generativos fora de Search; não altera inclusão ou ranking na Pesquisa Google. AI Overviews e AI Mode têm controle separado no Search Console.
- Anthropic: `Claude-SearchBot` é busca, `Claude-User` é recuperação iniciada pelo usuário e `ClaudeBot` é treinamento.
- Perplexity: `PerplexityBot` é busca e não coleta para treinamento de modelos-base; `Perplexity-User` é fetch iniciado pelo usuário e normalmente ignora robots.txt por ser uma ação solicitada.
- Apple: `Applebot` alimenta recursos de busca e pode fornecer contexto atualizado a respostas de IA; `Applebot-Extended` é o controle específico de treinamento de modelos-base.

## Duas políticas possíveis

### A — Máxima exposição a IA

Manter a permissão geral atual, permitindo agentes de busca, recuperação e treinamento. Favorece a maior abertura de conteúdo público, mas também permite coleta por agentes de treinamento.

### B — Descoberta com restrição de treinamento

Permitir os agentes de busca e recuperação iniciada pelo usuário, mas criar grupos específicos de bloqueio para `GPTBot`, `Google-Extended`, `ClaudeBot` e `Applebot-Extended`. Isso não bloqueia a busca comum desses provedores; porém, reduz o uso futuro do conteúdo nos contextos cobertos por esses controles. Não remove dados já coletados e não impede que terceiros reproduzam conteúdo público.

## Decisão pendente do proprietário

Não alterar `robots.txt` até a escolha explícita entre A e B. A mudança será feita em um arquivo único, validada para evitar que grupos específicos sejam anulados pela regra curinga e publicada em micro-rodada própria.

## Limites

- Robots.txt é uma instrução para crawlers que a respeitam, não mecanismo de segurança ou autenticação.
- Bloqueio de treinamento não garante exclusão retroativa de material já coletado.
- Permitir um crawler não garante indexação, citação, recomendação ou tráfego.
- `llms.txt` é um recurso experimental de contexto para agentes que decidam consultá-lo; não é requisito do Google Search nem garantia de presença em respostas de IA.

## Fontes oficiais

- OpenAI: https://developers.openai.com/api/docs/bots
- Google: https://developers.google.com/crawling/docs/google-extended
- Google AI Search: https://developers.google.com/search/docs/appearance/ai-features
- Anthropic: https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler
- Perplexity: https://docs.perplexity.ai/docs/resources/perplexity-crawlers
- Apple: https://support.apple.com/pt-br/119829
- Proposta llms.txt: https://llmstxt.org/
