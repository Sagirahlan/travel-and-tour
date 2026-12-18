#!/usr/bin/env bash
# Run on the server for EVERY release, as the virtual server user:
#   APP_DIR=/home/user/domains/yourdomain.com/app bash deploy.sh
# Assumes new code has been uploaded (git pull happened before, or release.zip extracted into APP_DIR).
set -euo pipefail

APP_DIR=${APP_DIR:-"/home/$USER/domains/${APP_DOMAIN:-yourdomain.com}/app"}
cd "$APP_DIR"

echo "== Composer (no dev) =="
composer install --no-dev --optimize-autoloader --no-interaction

echo "== Migrations =="
php artisan migrate --force

echo "== Caches =="
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache

echo "== Storage symlink =="
php artisan storage:link || true

echo "== Restart workers =="
php artisan queue:restart
supervisorctl restart steadfasttech-reverb steadfasttech-ssr 2>/dev/null || \
  echo "NOTE: restart reverb/ssr as root: supervisorctl restart steadfasttech-reverb steadfasttech-ssr"

echo "Deploy complete."
