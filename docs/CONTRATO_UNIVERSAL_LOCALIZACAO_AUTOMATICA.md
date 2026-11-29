# Contrato universal obrigatório — localização e endereço (29/11/2026)

**Decisão oficial do proprietário. Este contrato vale para TODOS os projetos, sites, buscadores, formulários, cadastros e funis do ecossistema.** Não é sugestão editorial nem exceção da Home. Toda nova implementação, correção ou adaptação deve obedecer ao contrato; projetos legados devem adotar em rodadas próprias sem regressão.

## Regra de produto
- Busca local por padrão: priorizar a região real do visitante e prestadores com cobertura declarada. Nunca apresentar resultado distante como próximo; ampliação nacional é alternativa explícita.
- Detectar e cruzar sinais disponíveis (IP, geolocalização aproximada, região de rede/operadora quando fonte lícita e confiável). Operadora/DDD/IP não provam rua, número, bairro ou posição precisa. Divergência exige validação pelo catálogo oficial; não adivinhar.
- GPS somente último recurso para melhorar precisão quando sinais anteriores forem insuficientes ou visitante pedir correção. Se autorização vigente, usar automaticamente; caso contrário, oferecer a ação de permissão do navegador. Nunca contornar permissão, compartilhar sem transparência ou exigir que usuário conceda GPS.
- **Endereço, município, UF e bairro devem ser detectados, pré-preenchidos e selecionados internamente uma única vez** quando a fonte for confiável e a finalidade exigir esses campos. Reutilizar contexto de busca/funil/página/sessão em passos posteriores, sem perguntar novamente. Mostrar resumo compacto corrigível. Não coletar rua/número quando basta cidade/UF.
- Não separar UF e cidade como dois passos obrigatórios. Uma localidade canônica, com identificador oficial IBGE no Brasil, possui a UF internamente. Em correção excepcional, permitir pré-digitação e auto-selecionar correspondência inequívoca (Curitiba/PR, Florianópolis/SC); somente homônimos/ambiguidade exigem desambiguação.
- Endereço de execução pode diferir da localização atual do aparelho. Preferência explícita do visitante prevalece; não sobrescrever um endereço validado do pedido com geolocalização tardia. Serviços remotos não precisam de rua/número.
- Dados não detectáveis com segurança permanecem não informados; oferecer complemento opcional ou pedir uma única vez somente se imprescindível para executar o serviço. CEP/rua/número exigem fonte adequada e confirmação quando necessário. Nunca inventar endereço/bairro, exigir seleção redundante ou confundir cidade-base com cidade efetivamente atendida.
- Privacidade: minimização, permissão, propósito explícito, TTL limitado de sessão; nunca persistir coordenadas brutas, IP ou dados de operadora em leads/URLs/logs/analytics. Endereço preciso privado, não deve ser divulgado.
- Integrações externas pagas, chaves, novos provedores de geocodificação e alterações de banco não são automaticamente autorizados. Reaproveitar componentes e provedores existentes.

## Implementação de referência EUT
Home oficial, diretório, área do cliente e funil público compartilham correção canônica de município/UF em sessão (TTL 6h), prioridade a contexto explícito e detecção Vercel IP. GPS do dispositivo usa integração existente com permissão. A substituição da lista estado + cidade por localidade única não altera LP2/LP3/LP4 (arquivos históricos), pagamentos, autorização, SEO ou dados. Vercel fornece cidade/UF aproximadas; a integração atual não oferece operadora corroborada nem endereço/rua/número/bairro confiáveis, portanto não inferir. A configuração de fonte precisa futura deve ser verificada e auditada antes de ativar.

## Aceitação
1. A primeira busca identifica região sem digitação obrigatória.
2. Cidade e UF aparecem juntas e são associadas ao catálogo, sem escolher estado.
3. Campo opcional de correção auto-resolve Curitiba e Florianópolis, homônimos não são inventados.
4. Abrir atendimento depois da busca não pergunta a localidade novamente; contexto preservado.
5. Falha/negação do GPS permite continuidade honesta, sem dados falsos; navegação nacional é explícita.
6. Sem regressão em acesso, dados privados, solicitações, SEO, LPs históricas, teclado e mobile.

## Rodada 1/5 — complemento postal da localização automática

- No campo único de correção, uma cidade ou um CEP completo são alternativas, nunca perguntas obrigatórias em sequência. Somente CEP com oito dígitos digitado voluntariamente dispara consulta ao ViaCEP (provedor já usado no cadastro profissional).
- O CEP da resposta deve corresponder exatamente ao consultado, com município, UF e ID IBGE validados no catálogo canônico. Bairro distintivo retornado pelo provedor é pré-selecionado e reutilizado em sessão, busca e atendimento; CEP genérico não inventa bairro. Respostas obsoletas ou incompatíveis não substituem a região anterior.
- A consulta descarta rua, complemento, número e CEP antes de persistir a localidade. A busca pública e o formulário de orientação não exigem endereço residencial completo. Se um fluxo privado de execução realmente precisar de rua/número, fontes válidas e consentimento específico devem ser implementados nesse fluxo, sem enviar endereço a URLs públicas.
- Continua indisponível a detecção confiável de bairro/rua diretamente por IP/operadora ou GPS da integração atual. A etapa postal complementa a detecção e não simula precisão.
