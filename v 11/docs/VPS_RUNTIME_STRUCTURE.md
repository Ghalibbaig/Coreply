# VPS Runtime Structure (Coreply)

This is the current intended production layout on VPS.

## 1) Filesystem Layout

```text
/var/www/coreply
  App.tsx
  package.json
  dist/                       # Built frontend served by nginx
  server/                     # Express backend source + dist
    .env
    dist/
  realtime-voice-server/      # Voice websocket server
    .env
  deploy/
    start.sh
    ecosystem.config.cjs
    nginx.conf
    fix-ssl.sh
  .env                        # Frontend build-time env
```

## 2) Process Model

- `coreply-backend` via PM2
  - cwd: `/var/www/coreply/server`
  - port: `3001`
- `coreply-voice` via PM2
  - cwd: `/var/www/coreply/realtime-voice-server`
  - port: `3002`
- `nginx`
  - listens on `80/443`
  - serves frontend static files from `/var/www/coreply/dist`
  - proxies:
    - `/api/*` -> `http://127.0.0.1:3001`
    - `/ws/voice` -> `http://127.0.0.1:3002`

## 3) Health Endpoints

- `GET /health`
- `GET /api/health`
- `GET /api/healthz`

All return JSON with status/uptime info.

## 4) Why Docker UI looked different

Hostinger Docker Manager shows Docker projects/containers only. Coreply is deployed outside Docker on VPS filesystem (`/var/www/coreply`), so app files do not appear in Docker project file views.

## 5) Daily Ops Commands

```bash
# app directory
cd /var/www/coreply

# restart deployment (build + PM2)
bash deploy/start.sh

# process status
pm2 status

# backend logs
pm2 logs coreply-backend --lines 100

# voice logs
pm2 logs coreply-voice --lines 100

# nginx status
nginx -t
systemctl status nginx

# port checks
ss -ltnp | grep -E ':80|:443|:3001|:3002'
```

## 6) Non-Negotiable Rules

- Keep Coreply public entrypoint on nginx (80/443) unless you intentionally migrate to Traefik.
- Do not let another proxy/container bind 80/443 for `coreply.my`.
- Keep voice on `3002` only (backend uses `3001`).
- Keep `/var/www/coreply/server/.env` and `/var/www/coreply/.env` present before deployment.
