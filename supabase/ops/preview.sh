#!/usr/bin/env bash
set -euo pipefail
: "${PROJECT_REF:?}" "${SUPABASE_DB_PASSWORD:?}" "${SUPABASE_ACCESS_TOKEN:?}"
[[ "$PROJECT_REF" =~ ^[a-z0-9]{20}$ && "$PROJECT_REF" == "$1" ]] || exit 2
export PGUSER="postgres.$PROJECT_REF" PGHOST="${POOL_HOST:?}" PGPORT=5432 PGDATABASE=postgres PGSSLMODE=require PGPASSWORD="$SUPABASE_DB_PASSWORD"
[[ "$PGHOST" =~ ^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$ ]] || exit 2
psql -X -v ON_ERROR_STOP=1 -f supabase/ops/check.sql
supabase link --project-ref "$PROJECT_REF"
supabase migration list --linked
supabase db push --linked --dry-run
if [[ "${2:-}" = apply ]]; then
 supabase db push --linked --yes
 for f in extract worker checkout payment-event; do
  supabase functions deploy "$f" --project-ref "$PROJECT_REF" --use-api
 done
 psql -X -v ON_ERROR_STOP=1 -f supabase/ops/check.sql
 psql -X -v ON_ERROR_STOP=1 -c "select 'public.study(text,jsonb)'::regprocedure, 'public.rooms(text,jsonb)'::regprocedure, 'public.shop(text,jsonb)'::regprocedure"
 if [[ "${INSTALL_JOBS:-}" = yes ]]; then
  for action in install validate; do psql -X -v ON_ERROR_STOP=1 -v action="$action" -f supabase/ops/jobs.sql; done
 fi
fi
