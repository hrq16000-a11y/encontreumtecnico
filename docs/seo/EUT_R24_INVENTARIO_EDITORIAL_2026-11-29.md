# R24.1 — inventário editorial reaproveitável

**Data:** 29/11/2026. **Escopo:** Encontre um Técnico. Base de conhecimento administrativa, primeira micro-rodada sem alteração de banco, UI ou rotas públicas.

## Implementação
- `src/lib/editorial-knowledge.ts` projeta somente guias existentes das páginas enriquecidas `/servicos/:slug`, com slug estável, descrição, conteúdo, datas existentes e caminho real do arquivo-fonte.
- FAQs e relações são reaproveitadas dos helpers públicos existentes, sem criar conteúdo, preços, fontes externas, autores ou datas de revisão não comprovados.
- Esta projeção de leitura não equivale a um CMS, aprovação editorial administrativa, publicação na web, permissão de escrita ou novo schema.
- Categorias e serviços continuam no catálogo administrativo existente; localizações continuam no IBGE existente. Não importar `service_requests`, contatos ou dados de clientes.

## Persistência e publicação — gate da próxima micro-rodada
- Banco dedicado EUT, sem nova infraestrutura. A versão futura deverá manter rascunhos administrativos privados, revisão e histórico auditado e atribuição de ator no servidor. O fluxo de publicação só disponibiliza conteúdo explicitamente aprovado e revisado, sem expor identidade administrativa ou dados privados.
- Reaproveitar papel administrativo com confirmação de e-mail em `auth.users` + `public.has_role`; metadados editáveis nunca concedem autorização. Nenhuma mudança de RLS atual nesta etapa.
- A listagem de branches do Supabase retornou exclusivamente a principal, com `MIGRATIONS_FAILED` no registro de branch (projeto ativo). Não há branch de homologação disponível. O executor não dispõe de PostgreSQL local/CLI/Docker. Não criar branch paga e não executar DDL real sem validação isolada e procedimento auditado.
- Próxima etapa: modelo incremental de rascunhos e versões em ambiente PostgreSQL descartável, ensaiar permissões anon/autenticado não admin/admin confirmado, concorrência e rollback; reconciliar histórico real de migrations antes de aplicar uma candidata à produção. Depois integrar ao módulo administrativo existente, com homologação autenticada e visual.
- Smoke local (Node 24, cópias temporárias com resolução explícita de extensões TypeScript): 8 guias e 32 FAQs, 8 URLs canônicas, relações válidas sem duplicação. Isso não substitui o CI nem homologação autenticada.
- Testes do inventário: paridade exata com guias, FAQs, datas e páginas canônicas; relações válidas; ausência de duplicação. Sem chamadas ao Supabase, provedores de IA ou rede externa.

A R24.1 não modifica runtime público: não exige redeploy. Não afirmar que a base já existe no banco ou que o módulo administrativo está completo.
