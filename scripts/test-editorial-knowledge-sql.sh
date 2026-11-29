#!/usr/bin/env bash
# Explicit local test target only; never accept a production database URL.
set -euo pipefail
cd "$(dirname "$0")/.."
export PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGDATABASE=eut_knowledge_fixture
: "${PGPASSWORD:?Set the disposable fixture database password}"
psql_local() { psql -X -v ON_ERROR_STOP=1 "$@"; }
if [[ "$(psql_local -Atc 'select current_database()')" != 'eut_knowledge_fixture' ]]; then
  echo 'Wrong test database' >&2; exit 1
fi
if [[ "$(psql_local -Atc "select count(*) from pg_namespace where nspname='auth' or nspname='eut_knowledge'")" != '0' ]]; then
  echo 'Fixture database must be fresh' >&2; exit 1
fi
sql=docs/sql/eut-editorial-knowledge
psql_local -f "$sql-fixture-20261129.sql"
psql_local -f "$sql-20261129.sql"
# Empty rollback must succeed, then fresh migration must work again.
psql_local -f "$sql-rollback-20261129.sql"
[[ "$(psql_local -Atc "select count(*) from pg_namespace where nspname='eut_knowledge'")" == 0 ]]
psql_local -f "$sql-20261129.sql"
psql_local -f "$sql-test-20261129.sql"
[[ "$(psql_local -Atc 'select count(*) from eut_knowledge.entries')" == 0 ]]
echo 'PASS: privileges, validation, workflow, history, clean rollback'

# Exercise concurrent commits against the same expected version, not just sequential stale writes.
actor=00000000-0000-4000-8000-000000000001
payload='{"title":"Concorrência fixture","summary":"Resumo","body":"Texto isolado"}'
entry_id=$(psql_local -Atq -v actor="$actor" -v payload="$payload" <<'SQL'
SET ROLE authenticated;
SET request.jwt.claim.sub=:'actor';
SELECT public.eut_admin_knowledge_write(NULL,0,'guide','concurrency-fixture','create',:'payload'::jsonb,'motivo teste criação')->>'id';
SQL
)
[[ "$entry_id" =~ ^[0-9a-f-]{36}$ ]]
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
race_write() {
  psql_local -v actor="$actor" -v entry_id="$entry_id" -v payload="$payload" <<'SQL'
\set VERBOSITY verbose
BEGIN;
SET ROLE authenticated;
SET request.jwt.claim.sub=:'actor';
SELECT public.eut_admin_knowledge_write(:'entry_id'::uuid,1,NULL,NULL,'save',:'payload'::jsonb,'motivo corrida teste');
SELECT pg_sleep(1);
COMMIT;
SQL
}
set +e
race_write >"$tmp/a" 2>&1 & a=$!
race_write >"$tmp/b" 2>&1 & b=$!
wait "$a"; sa=$?
wait "$b"; sb=$?
set -e
if [[ "$sa" == 0 && "$sb" != 0 ]]; then grep -q '40001' "$tmp/b"
elif [[ "$sb" == 0 && "$sa" != 0 ]]; then grep -q '40001' "$tmp/a"
else cat "$tmp/a" "$tmp/b"; echo 'Expected one success and one conflict' >&2; exit 1; fi
[[ "$(psql_local -Atc 'select current_revision from eut_knowledge.entries')" == 2 ]]
[[ "$(psql_local -Atc 'select count(*) from eut_knowledge.revisions')" == 2 ]]
echo 'PASS: concurrent edits serialize; stale write rejected (40001)'

if psql_local -f "$sql-rollback-20261129.sql" >"$tmp/rollback" 2>&1; then
  echo 'Rollback unexpectedly deleted content' >&2; exit 1
fi
grep -q 'Rollback bloqueado' "$tmp/rollback"
[[ "$(psql_local -Atc 'select count(*) from eut_knowledge.revisions')" == 2 ]]
echo 'PASS: populated rollback refuses to erase history'
