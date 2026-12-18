#!/usr/bin/env bash
# Run LOCALLY (Git Bash) to build assets and produce release.zip for upload.
set -euo pipefail

npm ci
npm run build:ssr

echo "== Packaging release.zip =="
rm -f release.zip
zip -r release.zip . \
  -x "node_modules/*" ".git/*" ".herd/*" \
  -x "storage/logs/*" "storage/framework/cache/data/*" "storage/framework/sessions/*" "storage/framework/views/*" \
  -x "*.env" ".env.backup" ".env.production" \
  -x "tests/*" "release.zip" "deploy/*"

echo "release.zip ready -> upload to server, then on the server:"
echo "  unzip release.zip -d /home/USER/domains/DOMAIN/app/"
echo "  APP_DIR=/home/USER/domains/DOMAIN/app bash deploy.sh"
