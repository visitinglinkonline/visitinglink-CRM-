#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
 echo "Install Node.js 24 first. See START-HERE.txt."
 exit 1
fi
if [ ! -f node_modules/next/package.json ] || [ ! -f node_modules/dotenv/package.json ]; then
 npm ci || exit 1
fi
node start-crm.cjs
