# Gate autenticado do diretório Admin 360° — #619

Escopo exclusivamente QA; complementa (não substitui) o gate de moderação em lote
de `.github/qa/eut-admin-619/`. O contrato estrutural permanece em AGENTS.md,
docs/PLANO-USUARIOS-UNIFICADOS-2026-11-17.md e
docs/admin/ROTEIRO_EVOLUCAO_360_2026-11-29.md.

## Paridade do contrato de leitura

O replay independente #595 (HEAD fixado em decb002946b401b6b4a6b5453555c7321e5057f4)
contém 91 migrations. A função eut_admin_users_unified_360 histórica tem MD5 de
prosrc f974c83d11911af60e29c6065b8aed70; o contrato versionado v1.2,
já comparado ao contrato vigente em produção na linha Admin 360, tem
dcc84f415eb99c8778a696626790fef4. A diferença é a rejeição de administradores
bloqueados em eut_moderation.blocked_accounts. O workflow verifica os dois
hashes e instala essa definição **somente** no PostgreSQL local descartável,
sem importar as migrations para a release nem modificar o Supabase produtivo.
Isso constitui evidência localizada, não paridade integral do banco ou
autorização de A1.9.

## Aceite específico

- 21 clientes sintéticos, um administrador, Auth real e RLS/RPC real.
- Diretório e editor de conta reais da candidata, em Chromium 390/768/1440.
- Busca por nome, filtro de papel/estado, página de 20, segunda página,
  atualização da lista reiniciando cursor; edição auditada do último registro
  para o primeiro e confirmação de releitura independente por UUID e listagem.
- Preservar busca, estado e tamanho da página; sem overflow; sessão de cliente
  separada sem acesso à administração; negativas anon/não-admin, proteção do
  administrador, logout real e verificação de credenciais nos logs locais.
- Falhar se alguma requisição do navegador sair de localhost. Chave de serviço
  exclusivamente no processo Node de preparação de dados sintéticos; nunca
  na aplicação/browser. Nenhum dado real, print de ficha ou segredo em logs.

Resultado: **não homologado até o CI do SHA exato ficar verde**. O build local
da montagem isolada não substitui o resultado de GoTrue/PostgREST/Chromium.
Não equivale a publicação, QA de produção, fechamento integral da A2 ou
aprovação de deploy. Preview hospedado/quotas, release e rollback permanecem
gates separados.
