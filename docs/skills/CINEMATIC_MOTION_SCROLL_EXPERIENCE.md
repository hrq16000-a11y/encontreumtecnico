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
