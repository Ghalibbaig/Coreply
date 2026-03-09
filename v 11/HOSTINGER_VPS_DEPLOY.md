# Hostinger VPS Deploy (GitHub Actions)

This project is deployed as a full-stack app:
- Frontend: Vite build (`dist`)
- Backend: Node/Express (`server/dist/index.js`)

The backend serves API routes and static frontend assets in production.

## 1) One-time VPS setup

```bash
sudo apt update
sudo apt install -y nginx git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2

sudo mkdir -p /var/www
cd /var/www
sudo git clone https://github.com/Ghalibbaig/Coreply.git coreply
sudo chown -R $USER:$USER /var/www/coreply
```

## 2) Create environment files on VPS

Create `/.env` in repo root (frontend build vars):

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_BACKEND_URL=https://your-domain.com
```

Create `/server/.env` (backend runtime vars):

```env
NODE_ENV=production
PORT=3001
FRONTEND_URL=https://your-domain.com
CORS_ORIGINS=https://your-domain.com,https://www.your-domain.com
# Add Gemini/OpenAI/Stripe/Twilio/etc secrets used by server routes
```

## 3) Start backend with PM2

```bash
cd /var/www/coreply/server
npm ci
npm run build
pm2 start dist/index.js --name coreply-api
pm2 save
pm2 startup
```

## 4) Nginx reverse proxy

Create `/etc/nginx/sites-available/coreply`:

```nginx
server {
    server_name your-domain.com www.your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable and reload:

```bash
sudo ln -s /etc/nginx/sites-available/coreply /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## 5) SSL

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

## 6) GitHub repository secrets

Set these in `Settings -> Secrets and variables -> Actions`:

- `VPS_HOST` (server IP or domain)
- `VPS_USER` (SSH user)
- `VPS_SSH_KEY` (private key content)
- `APP_DIR` (`/var/www/coreply`)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_BACKEND_URL` (`https://your-domain.com`)

## 7) Auto-deploy

Workflow file: `.github/workflows/deploy.yml`

On every push to `main`, GitHub Actions will:
1. Build frontend and backend in CI
2. SSH into VPS
3. Pull latest code
4. Build frontend + backend on VPS
5. Restart PM2 app `coreply-api`

## 8) Verify

- `https://your-domain.com/health` should return JSON
- App UI should load at `https://your-domain.com`
