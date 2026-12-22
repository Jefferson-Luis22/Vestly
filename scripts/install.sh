#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'if (process.versions.node.split(".")[0] !== "24") throw Error("Use Node.js 24")'
if [[ -d /workspace/scratch && -w /workspace/scratch ]]; then
  export npm_config_cache="${npm_config_cache:-/workspace/scratch/vestly-npm-cache}"
fi
npm ci
npm ls --depth=0
