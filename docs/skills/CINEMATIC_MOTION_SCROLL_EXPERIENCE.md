# Skill — Cinematic Motion & Scroll Experience

## Purpose

Reusable guidance for adding intentional, cinematic motion to existing web interfaces. The reference is a source of motion-language inspiration only. Do not reproduce its identity, copy, components, layout, assets, or site structure.

The goal is to make existing experiences feel more coherent and responsive through progressive motion, spatial depth, scroll choreography, kinetic typography, and useful microinteractions.

## Motion families

### 1. Scroll motion

Use scroll as a narrative input when it clarifies hierarchy or helps the user understand a sequence.

- Scroll-triggered reveal and stagger.
- Multi-layer parallax with restrained depth.
- Scroll-scrubbing for meaningful visual sequences.
- Sticky storytelling when the content benefits from a pinned explanation.
- Transitions between sections.
- Reversible motion when scrolling back upward.

Avoid trapping scroll, hijacking native navigation, or making essential content dependent on animation.

### 2. Spatial and 3D motion

- Perspective and depth through CSS 3D transforms.
- Subtle floating elements where they reinforce hierarchy.
- Pointer-based tilt only on appropriate desktop surfaces.
- Multi-axis rotation for decorative or explanatory objects.
- Layered depth and lighting with a clear focal point.

3D must be progressive enhancement. The page must remain complete and understandable if WebGL, pointer input, or motion is unavailable.

### 3. Cinematic typography

- Word- or line-based reveals for short, important headlines.
- Mask reveals and clip-path transitions.
- Blur-to-focus used sparingly.
- Staggered entry for related text.
- Scale and opacity transitions that preserve reading order.

Never animate long body copy in a way that delays reading or harms accessibility.

### 4. Microinteractions

- Button press and focus feedback.
- Subtle icon transitions.
- Card elevation or tilt where it communicates interactivity.
- Restrained border or surface emphasis.
- Magnetic pointer effects only when they do not impair hit targets.
- Clear state transitions for loading, success, errors, selection, and navigation.

Motion must not be the only way to communicate state.

### 5. Advanced scroll effects

- Horizontal sequences controlled by scroll only when the content genuinely benefits.
- Progressive image reveals.
- Pinned elements with an obvious exit.
- Synchronized timelines across related elements.
- Independent background movement with a low visual amplitude.

Do not add horizontal scrolling as decoration to ordinary forms, directories, or content pages.

## Technology selection

Inspect the existing stack and dependencies first. Prefer the smallest solution that fits the interaction.

| Technology | Appropriate use |
|---|---|
| Framer Motion / Motion for React | React component transitions, layout and presence |
| GSAP + ScrollTrigger | Complex timelines and scroll-scrubbed sequences |
| Three.js / React Three Fiber | Purposeful interactive 3D scenes |
| Lenis | Smooth scrolling only when native scrolling is insufficient |
| CSS transforms and keyframes | Lightweight depth, hover, reveal and state motion |
| Intersection Observer | Viewport entry and progressive activation |

Do not install every library. Do not introduce a second motion engine when the project already has a suitable dependency. A CSS or native browser solution is preferable for a small interaction.

## Design and implementation contract

1. Inspect the existing page, design tokens, component system, motion dependencies and route boundaries.
2. Identify the user purpose of each proposed animation before implementation.
3. Create reusable primitives only when multiple real components need the same behavior.
4. Prefer `transform` and `opacity`; avoid layout-affecting animation where possible.
5. Coordinate entries with deliberate timing and easing. Avoid random, continuous movement.
6. Preserve content order, keyboard behavior, forms, navigation, focus, validation and error states.
7. Keep essential content in the DOM and available without JavaScript animation.
8. Respect `prefers-reduced-motion`; remove parallax, scrubbing, tilt and nonessential movement when reduced motion is requested.
9. Use pointer/hover effects only when an equivalent touch and keyboard experience remains.
10. Keep animations short and purposeful; avoid repeated motion that competes with the task.

## Performance and resilience

- Do not block first render or delay primary content for motion assets.
- Lazy-load 3D and heavy media; provide a static fallback.
- Avoid forced synchronous layout, large blur filters, excessive shadows and continuous GPU work.
- Avoid animating width, height, top, left or other layout properties unless there is a measured reason.
- Do not degrade LCP, CLS, INP, accessibility, indexability or form completion.
- Pause or simplify off-screen continuous animation.
- Reduce intensity and remove expensive effects on mobile or low-capability devices.
- Do not add a smooth-scroll library by default or override browser scroll restoration.

## Responsive and accessibility acceptance

Validate the real page at:

- Mobile: 390px.
- Tablet: 768px.
- Desktop: 1440px.

Also verify:

- Keyboard-only navigation and visible focus.
- Screen-reader reading order and status announcements.
- `prefers-reduced-motion: reduce`.
- Touch operation without hover-only behavior.
- Zoom and text enlargement.
- No horizontal overflow or scroll trapping.
- Forms remain usable with the mobile virtual keyboard.

## Progressive application levels

- **Level 1 — Essential motion:** focus, hover/press, small reveals, state transitions.
- **Level 2 — Scroll narrative:** parallax, staggered reveals, pinned explanations and reversible transitions.
- **Level 3 — Spatial experience:** purposeful 3D, perspective and interactive objects.
- **Level 4 — Refinement:** timing, performance profiling, reduced-motion behavior, responsive tuning and accessibility review.

Choose the level per page. Do not apply every effect to every route.

## Project rules

- Preserve each project's identity, content, information architecture and business rules.
- Do not copy the reference website's branding, text, component hierarchy, assets or exact composition.
- Do not rebuild an existing page just to add motion.
- Keep experimental routes isolated and respect frozen LPs or protected release surfaces.
- Document files changed, dependencies reused or added, behavior, tests, performance observations and remaining limitations.
- Integrate and publish only after the affected flows and responsive states pass their gates.

## Review checklist

- [ ] Motion serves a user purpose.
- [ ] Existing dependencies were reused where possible.
- [ ] Reduced-motion behavior is implemented.
- [ ] Keyboard, touch and screen-reader behavior remain complete.
- [ ] No content is hidden behind animation.
- [ ] 390/768/1440 layouts remain stable.
- [ ] No scroll trapping or unexpected scroll hijacking.
- [ ] No material regression in LCP, CLS or INP.
- [ ] Heavy assets are lazy-loaded with a static fallback.
- [ ] Documentation and regression tests are updated.


## Continuidade permanente — portal vivo e método Reanimate (29/11/2026 BRT)

### Estado real das referências

- **Emil Kowalski:** já adotado como norma em AGENTS.md e [EMIL_DESIGN_ENGINEERING](EMIL_DESIGN_ENGINEERING.md). Upstream reconsultado [`cdc447ac47ade70daa931b5134a56f9ba0b26e95`](https://github.com/emilkowalski/skills/tree/cdc447ac47ade70daa931b5134a56f9ba0b26e95); `animate`, `emil-design-eng`. Não é biblioteca instalada no portal.
- **Reanimate:** [fonte oficial](https://github.com/NiazMorshed2007/reanimate/tree/3f7a55a2986a84ca2173e86ee9127eefe31d046d), README, `skills/reanimate/SKILL.md` e LICENSE MIT consultados. A pesquisa Git por commits com “reanimate” não retornou resultados; AGENTS, documentação de skills e package.json examinados não indicavam integração. Adota-se nesta rodada o **método** de análise de movimento, não o software/CLI. A licença MIT do projeto não concede direitos aos sites/ativos usados nos exemplos. Não copiar interface distintiva, conteúdo, código proprietário, assets, fontes ou shaders de terceiros; usar especificações autorais sobre superfícies do EUT.
- O upstream descreve primeira instalação de ferramentas de captura (~250 MB, Bun/Chromium/ffmpeg), normalmente várias iterações de comparação. Não executar setup, npx, captura GPU ou instalação por padrão. Usar apenas se referência específica autorizada e necessidade comprovada, com orçamento acordado; nenhuma execução Work/Lovable/Max. Para este recorte, CSS nativo e o stack existente bastam.

### Contrato permanente: vivo em todas as jornadas, não movimento compulsório

“100% dinâmico, animado, interativo e vivo” significa oferecer resposta útil à intenção do usuário e continuidade entre estados em todas as superfícies oficiais. Não animar 100% dos elementos, não atrasar informação, não competir com teclado, leitura, urgência ou conversão. Selecionar nível pelo uso: Home/editorial comportam narrativa progressiva; diretório e perfis usam feedback contextual; formulários e áreas privadas priorizam estados, foco e resposta imediata; administração não recebe efeitos caros/repetitivos. Preservar marca, SSR, LCP, CLS, INP, SEO, acessibilidade, dados reais, LPs e regras comerciais.

### Método de aplicação incremental (adaptado de Reanimate, sem clone)

1. Delimitar alvo, destino/rota e propósito: referência autorizada ou componente próprio. Registrar base Git, viewport, ação e quais elementos devem permanecer imóveis; não reproduzir visual de terceiro.
2. Registrar especificação curta: gatilho, ordem, propriedade, estado inicial/final, duração/curva, interrupção, saída, fallback e preferência de redução de movimento. Usar tokens do projeto; adotar CSS/WAAPI/IntersectionObserver antes de biblioteca; sem capturas ou scripts pesados sem necessidade.
3. Construir um único recorte no Git, dentro dos limites do contrato visual e sem novas dependências. Manter click/tap targets, foco, semântica, ordenação e conteúdo estável. Preferir transições interruptíveis; para narrativa por scroll, não sequestrar a rolagem e não ocultar conteúdo essencial.
4. Se houver referência visual específica, comparar a **linguagem** do movimento em mesmo viewport/gatilho, não buscar pixel-perfect de interface ou ativos terceiros. Para recorte próprio, comparação antes/depois da mesma superfície, 390/768/1440, teclado/toque, reduced-motion, legibilidade e performance. Registrar medidas/restrições reais; sem alegar captura ou equivalência frame a frame não realizada. CI já existente uma vez para o SHA alterado; não repetir auditorias da mesma árvore. Novas rodadas só corrigem lacunas demonstradas.
5. Publicar seletivamente a versão homologada e registrar feito/em andamento/falta no checkpoint central. Não misturar releases concorrentes (#616/#619/#630), alteração de dados ou LP2/LP3/LP4.

### V4.5-M1 — especificação do recorte oficial

| Alvo | Propósito/gatilho | Propriedade e duração | Interrupção/fallback |
| --- | --- | --- | --- |
| Ações “Encontrar agora” e “Pedir orientação” | Feedback de pressão de ponteiro/toque | Conteúdo interno scale(.97), 150ms, curva existente .2/.7/.2/1; botão mantém tamanho | Transição reversível; ação por teclado sem transform; foco, clique e CTA imediatos |
| Cartões de especialidades/modalidades | Indicação do destino e resposta à pressão | Imagem existente scale(1.015), seta translateX(4px), pressão 1px, 150ms; somente filhos | Hover em fine pointer; toque sem hover; card, textos e hit target imóveis; sem stagger |
| Três marcadores de seção | Ritmo de leitura ao entrar e sair do viewport | Regra decorativa 50→100% de escala horizontal; timeline de view e intervalo entry→cover 30%, linear | CSS progressivo em suporte nativo; marcador estático sem suporte/reduced-motion; nada escondido |
| Hero, abas, campos, listagem e controles de teclado | Conteúdo e ação imediatos | Sem novo efeito | Nenhuma restrição de acesso ou atraso |

Nenhuma dependência nova, loop, WebGL, mídia externa, hidden state adicional, scroll lock, alteração de rota/catálogo/consentimento ou envio. Hero e foto LCP seguem estáticos. O trabalho continua por micro-rodadas de V4.5, sem reabrir LP4 R9/R10 e sem declarar fechamento das sete rodadas executivas.


## V4.5-M2 — diretório e perfis públicos (30/11/2026 BRT)

**Superfícies:** cartão público de busca e perfil profissional publicado. O código central dessas rotas já estava presente no Production READY V4.2a; M2 acrescenta apenas comportamento visual, sem reconstruir diretório ou perfil.

| Alvo | Gatilho e propósito | Propriedade/duração | Fallback e limites |
| --- | --- | --- | --- |
| Avatar do cartão de técnico | Hover fine-pointer e pressão touch; resposta local sem mover o link | translateY(-2px) scale(1.025) no hover; scale(.985) no active; 180ms | Só o avatar; cartão e hit target imóveis; sem hover obrigatório |
| Ilustração Wrench do cartão | Hover; reforçar foco visual sem disputar o nome | Opacidade CSS .65 → 1, com cor original preservada; 180ms | Ícone decorativo aria-hidden; estático em toque e reduced-motion |
| Seta Ver perfil completo | Hover e foco por teclado; indicar continuidade | translate(3px,-2px), 180ms | Conteúdo e CTA não deslocam; foco permanece visível |
| Ações do perfil e serviços | Hover/foco nas ações de solicitar | Seta interna translate(3px,-2px), 180ms | Ação e hit target imediatos; sem transição de formulário ou filtro |
| Seções do perfil | Scroll natural; orientar progressão da leitura | Linha decorativa escala .38 → 1 por CSS view() | Fallback estático .38; reduced-motion estático 1; não oculta conteúdo nem controla scroll |
| CTA inferior mobile | Pressão touch; feedback no ícone | scale(.94), 180ms | Botão e área de toque permanecem estáveis |

Reutiliza CSS nativo e tokens atuais. Nenhuma dependência, JS de scroll, IntersectionObserver novo, loop, stagger, 3D, imagem externa ou biblioteca instalada. Não altera busca, ranking, filtros, paginação, IDs IBGE, elegibilidade, campos públicos/privados, dados, SEO/SSR, funil, contatos, pagamentos ou as LPs congeladas. CI da candidata deve ser lido no SHA exato; QA visual e publicação permanecem gates separados.
