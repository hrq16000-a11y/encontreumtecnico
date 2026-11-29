# R22 — auditoria de JSON-LD (início do gate global)

Após R22.1 (FAQ editorial) e R22.2 (breadcrumb de perfil), reaproveitar o smoke SSR existente. O novo validador percorre todos os blocos `application/ld+json` e os nós aninhados, inclusive `@graph`, sem executar scripts. Valida JSON, contexto, presença e unicidade dos tipos aplicáveis, Article (título, descrição, datas, imagem, publicação e vínculo canônico), FAQPage (pergunta/resposta, paridade com o HTML), BreadcrumbList (posições, nomes e URL final), CollectionPage e os campos básicos de WebSite/Organization. Reprova campos de contato/endereço não autorizados. Mensagens não reproduzem os dados do payload.

## Gate de regressão
Os testes em `src/routes/-public-seo-jsonld.test.tsx` entram no Vitest já executado pelo CI geral. Exercitam o head real das oito especialidades editoriais, cidade, categoria e perfil com fixtures sintéticas; renderizam o componente FAQ real; verificam ausência de schema em registros inexistentes e várias falhas intencionais. Não são prova de SSR HTTP de produção. Sem novas dependências.

## Gate HTTP
Com dependências instaladas, executar o smoke existente:
```sh
EUT_SEO_SMOKE_ORIGIN=https://www.encontreumtecnico.com.br \
EUT_SEO_CITY_PATH=/cidades/pr/jardim-alegre \
EUT_SEO_CATEGORY_PATH=/categorias/redes \
EUT_SEO_PROFILE_PATH=/tecnicos/SLUG-PUBLICO-VERIFICADO \
node scripts/eut-seo-ssr-http-smoke.mjs
```
Usar exclusivamente caminhos públicos reais verificados (substituir o exemplo de perfil). Cobre Home, oito especialidades, cidade, categoria e perfil reais, três caminhos inexistentes e seis verificações XML. Não consulta nem divulga dados privados. Falha com código não zero em qualquer erro. O smoke é opt-in para ambiente de homologação/produção, não requer banco em CI e não deve ser confundido com execução automática contra produção. O CI testa as saídas dos heads, não inicia SSR com Supabase.

## Limites
Esta é validação do contrato local, não validação semântica exaustiva do vocabulário Schema.org nem garantia de rich result ou indexação. Páginas de problemas/preços/cidades com FAQ não devem receber schema inventado; quando houver dados editoriais reais, ampliar os contratos e casos de teste. Outros projetos e URLs sem schema ainda precisam ser inventariados. Nenhuma alteração de runtime, rota, deploy, banco ou Lovable nesta micro-rodada.
