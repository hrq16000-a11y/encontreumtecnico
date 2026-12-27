# Cinematic Motion 360° — alinhamento de experiência digital

**Data:** 12/12/2026  
**Status:** diretriz documental complementar; não representa implementação, migração visual, merge ou publicação.

## 1. Objetivo e precedência

Registrar no Encontre um Técnico a diretriz global solicitada pelo responsável: experiências digitais novas e redesigns materiais devem ter direção de arte autoral, movimento intencional, interatividade e acabamento profissional. O movimento deixa de ser tratado apenas como decoração final e passa a integrar a arquitetura da experiência.

Este documento **não substitui** `AGENTS.md`, `docs/skills/ANTI_GENERIC_EXPERIENCE.md`, `docs/skills/EMIL_DESIGN_ENGINEERING.md`, `docs/skills/CINEMATIC_MOTION_SCROLL_EXPERIENCE.md`, nem contratos de SSR, SEO, privacidade, busca, perfis, funis, acessibilidade e desempenho. Em conflito, prevalecem os contratos específicos do Encontre um Técnico.

A diretriz aplica-se a novas superfícies públicas e redesigns materiais. Não autoriza migração em massa do portal existente nem altera código, dependências, banco, dados, publicação ou configuração de hospedagem.

## 2. Referências estudadas — princípios a adaptar

As referências são repertório de técnicas e composição. Não copiar marca, layout, conteúdo, assets, código proprietário, coreografia integral ou funil.

| Referência | Evidência observada | Princípio aproveitável no EUT |
|---|---|---|
| [Site Andrade](https://siteandrade.com.br/) + gravações mobile e desktop fornecidas | Abertura audiovisual com som desligado e opção de pular; progressão de texto; elementos gráficos/canvas de tecnologia; demonstrações de interfaces; conteúdo e CTA que continuam acessíveis sem a abertura. | Introdução opcional e curta em páginas de campanha, hero com identidade própria, demonstração de produto/serviço, transições guiadas e progressão visual responsiva. |
| [Mabiê](https://mabieds.com.br/) + HTML/CSS/JS fornecidos | Hero editorial com objetos/cartões em camadas; anel tipográfico; barra de progresso; marquee; reveals; trilho horizontal de produtos; tilt/glare; lightbox e drawer de sacola funcionais. | Profundidade e composição editorial, galerias, trilhos e feedback de interação. No EUT, adaptar para perfis, especialidades, cobertura e jornada de contato — não reproduzir uma loja ou sacola. |
| [Clicks Designer](https://clicksdesigner.com/) | Proposta de valor e oferta organizadas; portfólio de projetos; etapas de trabalho; apresentação de infraestrutura/segurança; prova e CTA distribuídos pela narrativa. | Clareza comercial, demonstração concreta, processo explicável, confiança e CTA recorrente com contexto. Não é referência para importar claims ou números de terceiros. |

## 3. Padrão mínimo por superfície

O padrão mínimo é **qualidade perceptível com propósito**, não um pacote idêntico de efeitos em todas as rotas.

### 3.1 Superfícies públicas de descoberta e conversão

Home, páginas de especialidade, cidade/região, serviços e campanhas devem avaliar:

- Hero autoral com hierarquia tipográfica e movimento de entrada que não atrase a compreensão.
- Ritmo entre seções, com pelo menos duas soluções de reveal quando a extensão da página justificar.
- Mídia real e relevante com reveal, enquadramento ou profundidade quando ajudar a explicar o serviço.
- Uma a três assinaturas visuais/motion próprias da página, justificadas pela jornada.
- Microinterações claras em CTA, links, navegação, seleção e feedback de formulário.
- Progressão/indicador de leitura apenas em narrativas longas.
- Transições de seção, parallax, pinning ou 3D somente quando explicarem algo; nunca como obrigação.

### 3.2 Busca, diretório, perfis e painel

A busca e a seleção de técnicos continuam prioritárias em velocidade, clareza e estabilidade:

- Filtros e seletores respondem imediatamente; não animar listas extensas de forma que atrase resultados.
- Cards e perfis podem ter feedback sutil de hover em dispositivos compatíveis, mantendo estado equivalente em toque e teclado.
- Mídia, cobertura, disponibilidade e evidências devem permanecer legíveis e verdadeiras.
- Painel administrativo privilegia densidade útil, foco, feedback de estado e operação rápida; sem abertura cinematográfica ou parallax decorativo.
- Nenhum movimento pode revelar telefone privado, dados de lead ou informação administrativa em HTML público/SSR.

## 4. Níveis de aplicação

1. **Essencial — obrigatório avaliar em toda nova superfície:** feedback de foco/press, transições de estado, reveals proporcionais, hierarquia tipográfica, navegação responsiva e reduced-motion.
2. **Narrativa de scroll — para páginas editoriais/comerciais:** progressão por capítulos, imagem em reveal, parallax moderado, sticky handoff e transições reversíveis quando melhorarem entendimento.
3. **Espacial/avançado — excepcional:** perspectiva 3D, canvas/WebGL e objetos interativos, com fallback estático, orçamento de performance e benefício demonstrável.

Cada capacidade deve ser marcada como `REQUIRED`, `OPTIONAL` ou `NOT_APPLICABLE`, com justificativa breve. Não usar o mesmo preset, hero ou sequência em todos os projetos.

## 5. Contratos inegociáveis do EUT

- Preservar SSR, conteúdo semântico no HTML, canonical, robots, sitemap e rotas reais.
- Preservar privacidade dos técnicos, leads e dados administrativos; nunca expor telefone privado ou dados de atendimento em mídia, JSON-LD, logs, URL ou HTML público.
- CTA deve abrir o funil canônico contextual, preservar origem/UTMs permitidas e reaproveitar dados confirmados; revisão e consentimento precedem o compartilhamento permitido.
- Busca/localidade deve manter a hierarquia de escolha e confirmação já documentada; movimento não pode sugerir GPS, cidade ou disponibilidade que não foram confirmados.
- Não alterar preço, pagamento, banco dedicado, RLS, integrações, gateway de IA ou publicação como efeito colateral de uma melhoria visual.
- Não adicionar biblioteca pesada por padrão. Inspecionar stack e primitives existentes; CSS/APIs nativas/IntersectionObserver primeiro. GSAP/ScrollTrigger, Lottie ou 3D somente com justificativa específica e custo validado.
- Conteúdo e controles permanecem disponíveis sem JavaScript e sem animação.

## 6. Acessibilidade, mobile e desempenho

Aceite visual e funcional em 390, 768 e 1440 px, complementado por teste de teclado/foco, toque, zoom, textos longos, overflow e `prefers-reduced-motion: reduce`.

Em reduced motion: remover parallax, pinning/scrub, tilt e loops não essenciais; revelar conteúdo imediatamente; manter todos os controles. Em mobile: não depender de hover, reduzir profundidade e mídia pesada, preservar rolagem nativa e alvos de toque.

Priorizar `transform`, `opacity` e `clip-path` limitado. Não animar propriedades de layout em loop. Medir impacto real em LCP, CLS, INP, main thread, bundle e bateria quando o escopo justificar. Não declarar aprovação sem evidência.

## 7. Registro e execução

Para cada futura mudança visual material, registrar no PR: superfície, creative brief, motion profile, 1–3 signature moments, capabilities avaliadas, fallback mobile/reduced-motion, dependências/justificativa, evidência antes/durante/depois e gates locais.

**Estado desta atualização:** somente diretriz documental. Nenhum runtime, dependência, dado, banco, funil, configuração de deploy ou produção foi alterado. Implementação exige micro-PR específica, preservação dos contratos e fluxo de publicação vigente do EUT.
