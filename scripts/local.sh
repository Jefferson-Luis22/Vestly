#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'if (process.versions.node.split(".")[0] !== "24") throw Error("Use Node.js 24")'
# As variáveis do processo prevalecem sobre arquivos .env do Vite.
export VITE_SUPABASE_URL='' VITE_SUPABASE_PUBLISHABLE_KEY='' VITE_VAPID_PUBLIC=''
exec npm run dev -- --host 127.0.0.1 --port "${VESTLY_PORT:-5173}" --strictPort
