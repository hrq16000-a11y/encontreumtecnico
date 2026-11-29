# R25.3 — implantação controlada das referências reais de preços

**Estado em 29/11/2026: aplicada e verificada no Supabase dedicado do Encontre um Técnico.** Não equivale a painel funcional, disponibilidade de fontes reais, estimativas, publicação de preços ou deploy web. Continuidade da [R25.1](EUT_R25_INVENTARIO_PRECOS_REAIS_2026-11-29.md) e da [R25.2](EUT_R25_PERSISTENCIA_PRECOS_2026-11-29.md).

## Autorização e identidade da mudança

- Continuidade imediata após solicitação de autorização específica para a R25.3; usuário autorizou prosseguimento. Escopo: somente DDL aditiva da candidata já homologada, sem dados iniciais.
- Projeto dedicado EUT, ref `pqtzhctvjbfcunmrvxne`, PostgreSQL 17.11. Executor/owner `postgres`. Nenhum novo banco, mudança de configuração, credencial, exposição de schema, seed ou alteração de dados reais.
- [PR #550](https://github.com/hrq16000-a11y/encontreumtecnico/pull/550) integrada em `6ed0280054f8cbe6945c0d703ace75aa8cec1dcf`. HEAD homologado `27f205e2930388becd9480ce63fafec36dd72ebd`, [PostgreSQL isolado SUCCESS](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46233736139), [CI SUCCESS (1061 testes e build)](https://github.com/hrq16000-a11y/encontreumtecnico/actions/runs/46233736134). SQL exato da main [eut-price-references-20261129.sql](../sql/eut-price-references-20261129.sql), blob `ab3db2b3259116496e4b4f8d06e436a11417f3db`, comparado antes da execução.
- Migration registrada no histórico Supabase: **`20261129063735 eut_price_references_r25_2`** (06:37 UTC / 03:37 Brasília). Resultado success; aplicação transacional. Nenhum DDL adicional ou não homologado.

## Pré-verificação e verificação posterior

Pré: schema privado `eut_knowledge` existente, owner postgres, admin_actor confirmado (auth.uid + has_role + e-mail confirmado, search_path fixo); catálogos existentes `eut_service_categories`, `eut_service_types`, `eut_ibge_municipalities` e colunas compatíveis. Ausência de objetos R25; R24 entries/revisions = 0/0, grants e RLS preservados.

Pós: `price_references` e `price_revisions` = **0/0 registros**, ambas RLS habilitado, 0 políticas permissivas, owner postgres; 13 constraints validadas, incluindo FK de revisão atual diferível e inicial deferida. Nenhum privilégio direto de tabela (SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER) para anon, authenticated ou service_role; R24 continua 0/0 e com mesmos grants.

- Duas RPCs `public.eut_admin_price_reference_read/write` SECURITY INVOKER; funções internas `eut_knowledge.admin_price_read/write` SECURITY DEFINER com admin_actor obrigatório. Somente authenticated pode executar estas interfaces; os dois validadores e admin_actor não têm execute de cliente. Todas as funções R25 com search_path=pg_catalog.
- Smoke em transação READ ONLY com identidades vazias e SET LOCAL ROLE anon, service_role e authenticated: cada papel teve rejeitados read RPC, write RPC e acesso direto à tabela (SQLSTATE 42501). PASS; ROLLBACK ao fim. Não houve login real, impersonação de conta, criação de preço, extração de contatos nem manipulação de usuários.
- Supabase Security Advisor antes/depois: 7 avisos anon security definer, 71 authenticated security definer e 1 proteção de senhas vazadas, inalterados e pré-existentes. Aumento 51→53 de INFO [RLS sem política](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), intencional em duas tabelas privadas sem acesso direto. Nenhum novo WARN de segurança identificado.
- Performance Advisor: INFO [FK sem índice cobrindo todas as colunas](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys) em `eut_prices_current_revision_fk` (mesmo padrão preexistente em R24). Não foi criado índice extra sem evidência de carga: PK id já restringe identidade, não se apagam revisões. Reavaliar com dados reais e EXPLAIN antes de crescimento; não confundir INFO com teste de performance em produção.
- Rollback versionado [eut-price-references-rollback-20261129.sql](../sql/eut-price-references-rollback-20261129.sql), testado no CI; recusa remover tabelas com registros, preserva R24, exige autorização específica para executar. Não executado em produção.

## Continuidade

R25.4: integrar a administração de referências reais ao painel/catálogo existente. Reutilizar os componentes e contratos canônicos, autocomplete de categoria/serviço e IBGE, preços por unidade, composição marcada desconhecida quando aplicável, fonte/escopo/método/vigência, revisão e motivo, histórico e indisponibilidade. Nenhuma rota pública nova, estimativa, agrupamento de preço ou IA até dados reais avaliados e homologação. R24.4 permanece com QA autenticado pendente (PR #539). Não presumir admin login, preço verdadeiro ou representatividade. Preservar publicações concorrentes. Merge documental não exige deployment Vercel; sem Lovable/Max.
