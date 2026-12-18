#!/usr/bin/env bash
# Run ONCE on the server, as root, after code is uploaded:
#   USER=vserveruser DOMAIN=yourdomain.com bash server-setup.sh
set -euo pipefail

USER=${USER:?set USER=vserveruser}
DOMAIN=${DOMAIN:?set DOMAIN=yourdomain.com}
APP_DIR="/home/${USER}/domains/${DOMAIN}/app"

echo "== Installing Supervisor =="
apt-get update -y
apt-get install -y supervisor

echo "== Enabling Apache proxy modules (Reverb wss) =="
a2enmod proxy proxy_http proxy_wstunnel rewrite headers || true
systemctl reload apache2 || true

echo "== Installing Supervisor programs =="
DIR=/etc/supervisor/conf.d
sed "s/@USER@/${USER}/g; s/@DOMAIN@/${DOMAIN}/g" supervisor-queue.conf  > $DIR/steadfasttech-queue.conf
sed "s/@USER@/${USER}/g; s/@DOMAIN@/${DOMAIN}/g" supervisor-reverb.conf > $DIR/steadfasttech-reverb.conf
sed "s/@USER@/${USER}/g; s/@DOMAIN@/${DOMAIN}/g" supervisor-ssr.conf     > $DIR/steadfasttech-ssr.conf

echo "== Permissions =="
chown -R ${USER}:${USER} ${APP_DIR}
find ${APP_DIR}/storage ${APP_DIR}/bootstrap/cache -type d -exec chmod ug+rwx {} +
find ${APP_DIR}/storage ${APP_DIR}/bootstrap/cache -type f -exec chmod ug+rw {} +

echo "== Supervisor start =="
supervisorctl reread
supervisorctl update
supervisorctl start all

echo "== Laravel schedule cron (every minute) =="
CRON_LINE='* * * * * php ${APP_DIR}/artisan schedule:run >> /dev/null 2>&1'
( crontab -u ${USER} -l 2>/dev/null | grep -v "schedule:run"; echo "${CRON_LINE}" ) | crontab -u ${USER} -

echo "Done. Check: supervisorctl status"
