# LP3 — Home atual congelada

Solicitada em 29/11/2026. Origem Production READY: `5a91b57a72434e5a3bb2508a9354d641e8acb4aa`, deployment `dpl_3LzqJJ4BsEvEbrUntHCAKjjNZ7Vk`.

- Rota SSR pública `/lp3`, canonical próprio e index, follow. Incluída no sitemap base. A indexação efetiva depende dos buscadores; duplicidade pode levar à escolha de outra canonical.
- Snapshot: `src/routes/lp3.tsx`, `src/components/lp3/`, `src/assets/lp3/`, `public/lp3-assets/`. Não importar a Home principal, nem propagá-la via futuras mudanças visuais. Paleta e motion locais; imagens originais versionadas por blob. Header/footer próprios; rotas de navegação e motores autorizados permanecem oficiais.
- Rascunhos `lp3-home` e `lp3-problem` separados; correções de segurança, consentimento, APIs, catálogo ativo, cobertura, dados públicos, auth, UI compartilhada estritamente funcional e infraestrutura continuam vigentes. FAQ e dados de cobertura ativos podem mudar por necessidade factual/legal. O slot patrocinado restrito à Home canônica não é replicado sem autorização de veiculação específica. Não modificar LP2.
- Congelamento permanente: não redesenhar, atualizar conteúdo editorial ou aplicar mudanças visuais em lote à LP3. Exceções: correção essencial de segurança, indisponibilidade, acessibilidade, obrigação legal ou autorização explícita do proprietário. Preservar o SHA de referência.
- Validação necessária: build/TypeScript, SSR 200, canonical, robots, sitemap, navegação e busca, 390/768/1440; nenhuma criação de lead real. Ainda não é evidência de publicação.
