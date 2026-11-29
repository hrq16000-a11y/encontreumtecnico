# R24.2 — persistência editorial privada (candidata)

**Data:** 29/11/2026. **Projeto:** Encontre um Técnico. **Estado:** candidata SQL em homologação isolada, não aplicada ao Supabase de produção. Não alimentar páginas públicas, recomendações, sitemap ou analytics ainda.

## Contrato e limites

- Reutiliza o Supabase dedicado, `public.eut_service_categories`, `public.has_role(uuid, app_role)` e a identidade confirmada em `auth.users`. A leitura R24.1 permanece intacta. Não cria outro projeto, catálogo, usuário, cidade ou painel.
- `eut_knowledge.entries`: identificador/slug/tipo estáveis, autor e criação derivados do servidor. `(kind,slug)` único. `eut_knowledge.revisions`: snapshot editorial com número de revisão, ação, estado, autor da alteração, motivo e data do banco. A revisão corrente é vinculada por FK deferida. Histórico completo e privado.
- Guias, artigos, problemas, sintomas, soluções, FAQ, prevenção, critérios de contratação e fontes podem ser representados. Categoria é referência validada do catálogo existente, sem impor FK que impeça sua manutenção. Preços reais (R25), localizações/relacionamentos especializados e publicação são etapas posteriores e não são inventados. Corpo é texto editorial, não HTML público; metadados SEO e fonte HTTPS opcionais, sem afirmar que a fonte foi verificada. Nenhum dado de solicitação/cliente importado.
- O estado `approved` significa aprovação **interna**, não publicação. Somente `draft` aceita edição; `review` → `approve`; `archive` e `reopen` preservam todos os snapshots. Revisões antigas não são sobrescritas. Sem DELETE ou publicação pelas RPCs. Uma aprovação não pode editar o conteúdo. O único admin pode revisar/aprovar, sem exigir uma segunda conta fictícia.
- `public.eut_admin_knowledge_write(p_entry_id, p_expected_revision, p_kind, p_slug, p_action, p_payload, p_reason)`: criação usa ID nulo, revisão 0, tipo/slug e snapshot; mudança usa ID existente, revisão esperada, tipo/slug nulos. Snapshot completo permitido somente `create`/`save`. Transições usam payload SQL NULL. Retorno ID, revisão e estado e erro de concorrência `40001` (não repetir automaticamente; recarregar).
- `public.eut_admin_knowledge_read(p_entry_id,p_limit,p_offset)`: ID nulo lista revisão corrente (metadados, sem corpo); ID existente retorna histórico completo paginado. Limite 1–100, offset 0–100000. Sem e-mail ou telefone nas respostas; UUIDs de atores só para admin. Erro autêntico e não sucesso simulado.
- RLS ativa nas duas tabelas, sem políticas permissivas nem grants diretos (inclusive `service_role`). RPCs públicas SECURITY INVOKER concedidas só a `authenticated`; funções privilegiadas são SECURITY DEFINER no schema não exposto, com `search_path=pg_catalog` e autorização pela identidade real + papel + e-mail confirmado a cada chamada. Revoga grants automáticos e não usa `user_metadata`. Não expor o schema `eut_knowledge` na Data API; nenhuma configuração de API alterada.

## Homologação isolada

Arquivos em `docs/sql/` são candidatos explícitos, não migrations automáticas. O workflow `Editorial knowledge SQL` roda apenas quando se alteram esses arquivos/teste/workflow (ou manualmente). PostgreSQL 17 descartável no runner GitHub, credencial local fictícia; o shell força localhost e banco exclusivo vazio. O banco simulado reproduz contratos necessários de `auth.uid`, `auth.users`, `has_role`, categorias e grants herdados, **não é um clone real Supabase nem prova integração PostgREST/produção**.

Casos: RLS e grants; anon, identidade ausente, usuário comum simulando metadata admin, admin não confirmado e service_role negados; admin confirmado com CRUD sem DELETE, limites e categoria, fonte, motivo; falso ator; slug duplicado; transição proibida; histórico e paginação; concorrência de dois commits (um ganha, outro 40001); rollback vazio e bloqueio do rollback preenchido. CI geral existente preservado. Não cadastrar leads ou conteúdo fictício no banco real.

## Gate de aplicação real (micro-rodada posterior)

1. Confirmar projeto EUT ativo, schema ausente, assinaturas, permissões, owner dos objetos e histórico de migrations. Em 29/11 verificou-se PostgreSQL 17.11, categoria slug text, confirmação de e-mail timestamptz, `has_role` existente, nenhum schema/RPC novo; branch principal registra `MIGRATIONS_FAILED` sem branch isolada. Não resolver essa marca inventando histórico, resetando ou reaplicando migrations existentes.
2. Registrar SHA candidato e gates SQL + CI geral; obter procedimento auditado para aplicar **somente** esta candidata aditiva, com registro de migration oficial e advisors posteriores. Não abrir branch Supabase paga. Confirmar que `eut_knowledge` não é exposto pela Data API; nenhuma mudança de configuração necessária nesta candidata.
3. Validar metadados reais após eventual aplicação: RLS, grants, schemas, funções, owners, zero registros e não exposição; não inserir fixture em produção. Homologar integração autenticada isoladamente antes de adicionar UI ao painel existente e antes de ligar qualquer rota pública.
4. Rollback separado e explícito: somente se vazio, com lock e sem CASCADE. Quando houver dados, não apagar versões; desabilitar consumidores/rollback de aplicativo e preservar armazenamento para recuperação, mediante nova operação auditada. Não tocar tabelas originais.

**Custo:** nenhuma infraestrutura persistente nova, nenhuma fila Lovable/Max; pipeline utiliza runner descartável existente e não necessita deploy Vercel. Não se garante que minutos de CI sejam ilimitados; sem novo serviço/assinatura.
