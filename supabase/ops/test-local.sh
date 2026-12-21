#!/usr/bin/env bash
# Apenas na pilha descartável da CLI. Nunca aceita URL remota.
set -euo pipefail
export PGHOST=127.0.0.1 PGPORT=54322 PGUSER=postgres PGDATABASE=postgres PGPASSWORD=postgres
sql() { psql -X -qAt -v ON_ERROR_STOP=1 "$@"; }
a=$(sql -c 'select gen_random_uuid()')
b=$(sql -c 'select gen_random_uuid()')
sql <<SQL
insert into auth.users(id) values ('$a'),('$b');
insert into vestly_private.coupons(code,partner,partner_name,bp,cap) values ('RACE','teste','Teste',1500,1);
SQL
reserve() {
 sql -c "begin; select public.payment('reserve',jsonb_build_object('buyer','$1','code','RACE','total',13592))->>'total';select pg_sleep(0.3);commit;"
}
reserve "$a" > "$RUNNER_TEMP/a" 2>&1 & first=$!
reserve "$b" > "$RUNNER_TEMP/b" 2>&1 & second=$!
wait "$first" || true
wait "$second" || true
test "$(sql -c "select count(*) from vestly_private.orders where code='RACE' and total=13592")" = 1
grep -q 'Cupom indisponível' "$RUNNER_TEMP/a" "$RUNNER_TEMP/b"
sql -c "select vault.create_secret('https://127.0.0.1:1','vestly_url'),vault.create_secret(gen_random_uuid()::text,'vestly_job')" >/dev/null
for action in install install validate pause resume validate remove; do
 sql -v action="$action" -f supabase/ops/jobs.sql
done
test "$(sql -c "select count(*) from cron.job where jobname='vestly-worker'")" = 0
