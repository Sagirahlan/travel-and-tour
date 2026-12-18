# Virtualmin Deployment Guide (Steadfast Tech / travel-and-tour)

Laravel + Inertia Vue (SSR enabled) + Reverb websockets + database queue + NABRoll payments.

## 0. Replace placeholders

In every file: `yourdomain.com`, `vserveruser`, DB credentials, SMTP, NABROLL live keys.
Generate Reverb secrets: `openssl rand -base64 24` (x3: id/key/secret).

## 1. Virtualmin panel setup (do in the UI)

1. **Create virtual server** for `yourdomain.com` (note the Unix user, e.g. `vserveruser`).
2. **Enable SSL**: Server Configuration -> Manage SSL Certificate -> Let's Encrypt (for `yourdomain.com` + `www` + `reverb`).
3. **MySQL**: Edit Virtual Server -> Enabled Features -> MySQL. Create DB `travel` -> becomes `vserveruser_travel`.
4. **PHP**: Virtualmin -> PHP Configuration. PHP 8.3+, extensions: mbstring, curl, dom/xml, zip, intl, bcmath, gd, mysql, opcache. Mode: FPM.
5. **Document root** (critical): point the website to `~/app/public` instead of `public_html`:
   - Either: Server Configuration -> Website Options -> set document root to `/home/vserveruser/domains/yourdomain.com/app/public`
   - Or fallback: `ln -sfn ~/domains/yourdomain.com/app/public ~/domains/yourdomain.com/public_html`
6. **Create subserver** `reverb.yourdomain.com` (Sub-server) and paste `apache-reverb.conf` contents into its directives. Enable proxy modules (done by server-setup.sh).

## 2. Upload code

Locally:
```bash
bash deploy/virtualmin/build-release.sh        # builds assets, creates release.zip
scp release.zip vserveruser@SERVER:~/
```

On the server:
```bash
mkdir -p ~/domains/yourdomain.com/app
unzip ~/release.zip -d ~/domains/yourdomain.com/app/
cd ~/domains/yourdomain.com/app
cp .env.production .env      # fill in ALL CHANGEME values first
php artisan key:generate --force
```

## 3. One-time server setup (as root)

```bash
cd /home/vserveruser/domains/yourdomain.com/app/deploy/virtualmin
USER=vserveruser DOMAIN=yourdomain.com bash server-setup.sh
supervisorctl status   # steadfasttech-queue, steadfasttech-reverb, steadfasttech-ssr should be RUNNING
```

## 4. First migration + deploy

```bash
APP_DIR=/home/vserveruser/domains/yourdomain.com/app bash deploy.sh
```

## 5. NABROLL

Register webhook with the gateway: `https://yourdomain.com/api/webhooks/nabroll` (HTTPS, no auth headers).
Set live `NABROLL_BASE_URL`, `NABROLL_PUBLIC_KEY`, `NABROLL_SECRET_KEY` in `.env`, then:
``php artisan config:cache && php artisan queue:restart``

## Verify

- Site loads: https://yourdomain.com
- Websockets: open browser devtools -> WS connection to `wss://reverb.yourdomain.com`
- Queue: `supervisorctl status` -> steadfasttech-queue RUNNING
- SSR: `curl -s localhost:13714` responds (or check steadfasttech-ssr log)
- Webhook: `curl -X POST https://yourdomain.com/api/webhooks/nabroll -d '{}'` -> should return 4xx JSON (not 404/500)
