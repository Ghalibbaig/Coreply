# 🚀 Coreply Premium Mobile App - Deployment Guide

**Date:** May 15, 2026  
**Build Size:** 397.68 KB (gzipped)  
**Status:** ✅ Ready for Production

---

## Phase 3 Complete ✓

### What's New in This Release
- **Premium Design System**: Electric Blue (#2563EB) primary color across all screens
- **Framer Motion Animations**: Smooth stagger effects on WorkspacesScreen, Sidebar, UnifiedInboxScreen, AuthScreen
- **Glassmorphic Auth**: Modern backdrop-blur UI with gradient animations
- **PWA Fully Configured**: 52 precached entries, service worker generated, installable
- **Dark Mode Complete**: Proper contrast ratios and gradient backgrounds for dark mode
- **Mobile-First**: Responsive design optimized for all breakpoints

### Build Summary
```
✓ 2403 modules transformed
✓ Built in 10.54s
✓ Zero TypeScript errors
✓ PWA manifest generated (52 entries)
✓ Service worker (sw.js) ready
```

---

## Deployment Steps

## Recommended: GitHub Actions deployment

This repository is already connected to `Ghalibbaig/Coreply` and contains an
automatic deployment workflow at
[`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml). A push to
`main` causes GitHub Actions to SSH to the VPS, pull the latest repository
commit, run the frontend/backend/voice build, restart PM2, reload Nginx, and
run the production health checks.

Configure these repository secrets in GitHub:

| Secret | Required | Value |
|---|---|---|
| `VPS_HOST` | Yes | `145.79.25.140` or the hosting hostname |
| `VPS_USER` | Yes | SSH login user, such as `u913596589` |
| `VPS_PORT` | No | SSH port, such as `65002`; defaults to `22` |
| `VPS_SSH_KEY` | Yes | Private key whose public key is authorized on the VPS |
| `APP_DIR` | No | Checkout directory; defaults to `/var/www/coreply` |
| `VPS_DOMAIN` | No | Public domain; defaults to `coreply.my` |

The checkout is expected at `$APP_DIR`, with the app source in
`$APP_DIR/v 11`. The server must be able to run `git pull --ff-only origin
main`.

For a root Ubuntu VPS, complete the one-time setup:

```bash
cd "/var/www/coreply/v 11"
bash deploy/server-setup.sh
```

For the website SSH account `u913596589@145.79.25.140:65002`, do not run
`server-setup.sh`: it requires root access, Nginx, UFW, and system packages.
First confirm the hosting account supports Node.js and a long-running Node
process; the deployment scripts may need a hosting-specific app start command.

The current account has no Node.js/npm, so use the local-build static upload:

```powershell
.\deploy\upload-website.ps1
```

The script builds locally and uploads `dist/` to:

```text
/home/u913596589/domains/coreply.my/public_html
```

The backend and realtime voice services cannot run on this hosting account and
must remain on the separate root VPS or another Node-capable server.

Runtime secrets stay on the VPS in the environment files used by the
frontend, backend, and realtime voice server. Do not commit them or place
them in GitHub Actions logs.

### Legacy root-VPS deployment

The following section applies only to the separate root Ubuntu server at
`179.197.241.174`. It does not apply to the website SSH account.

### Step 1: Upload to VPS

The PowerShell upload is a manual bootstrap/recovery fallback. It is not the
normal deployment path when GitHub Actions is configured.

Run this PowerShell script **from your Windows machine**:

```powershell
.\deploy\upload-to-vps.ps1
```

**What it does:**
- Connects to VPS at **179.197.241.174** via SSH
- Uploads all app files to `/var/www/coreply`
- Excludes: `node_modules/`, `dist/`, `.git/`
- Takes ~1-2 minutes

**Requirements:**
- OpenSSH installed (built-in on Windows 10/11)
- SSH access to root@179.197.241.174

### Step 2: Server Setup (First Deploy Only)

SSH into VPS:
```bash
ssh root@179.197.241.174
```

Run one-time setup:
```bash
bash /var/www/coreply/deploy/server-setup.sh
```

**What it does:**
- Updates system packages
- Installs Node.js 20 LTS
- Installs Nginx, PM2, SSL (Let's Encrypt)
- Configures firewall
- Sets up environment variables

**Time:** ~5-10 minutes

### Step 3: Install Dependencies & Start

Still in SSH session:
```bash
cd /var/www/coreply

# Install npm packages
npm install

# Build production bundle
npm run build

# Start with PM2 (process manager)
bash deploy/start.sh
```

**What it does:**
- Installs 317 npm packages
- Builds optimized bundle to `dist/`
- Starts app on port 3000 (proxied via Nginx)
- Enables auto-restart on crash/reboot

### Step 4: Verify Deployment

Check app is running:
```bash
pm2 status
pm2 logs coreply
```

Visit in browser:
- **HTTP:** http://179.197.241.174 (auto-redirects to HTTPS)
- **HTTPS:** https://179.197.241.174 (SSL self-signed on fresh install)

---

## Key Files Modified This Session

### Color System
- ✅ **50+ TSX files**: Updated all `indigo-*` → `primary-*` classes
- ✅ **tailwind.config.cjs**: Complete color palette overhaul
- ✅ **Design tokens**: Primary blue, accent cyan, semantic colors

### Screen Redesigns
- ✅ **WorkspacesScreen**: Framer Motion stagger grid animations
- ✅ **Sidebar**: Premium gradient logo, improved nav styling
- ✅ **UnifiedInboxScreen**: Motion-wrapped conversation list
- ✅ **AuthScreen**: Glassmorphic form, gradient background, animated logo
- ✅ **AllAgentsScreen**: Framer Motion imports added

### PWA & Theme
- ✅ **App.tsx**: ThemeProvider + PWAInstallBanner wrapper
- ✅ **vite.config.ts**: VitePWA plugin with full manifest
- ✅ **ThemeContext**: Light/dark/system modes with localStorage
- ✅ **Components**: Button, Card, Badge updated with new colors

---

## Build Artifacts

```
dist/
├── index.html                    (5.88 KB)
├── manifest.webmanifest          (0.48 KB) - PWA manifest
├── sw.js                          (Service Worker)
├── registerSW.js                 (PWA register)
└── assets/
    ├── index-*.js               (397.68 KB gzipped) - Main bundle
    ├── index-*.css              (181.88 KB) - Tailwind + custom styles
    ├── vendor-react-*.js        (11.79 KB) - React
    ├── vendor-supabase-*.js     (173.26 KB) - Supabase
    └── [Screen bundles]         (10-212 KB each)
```

---

## Rollback (If Needed)

If deployment has issues, rollback to previous version:

```bash
ssh root@179.197.241.174
cd /var/www/coreply

# Stop current version
pm2 stop coreply

# Git checkout previous
git checkout main  # or specific commit

# Rebuild & restart
npm run build
pm2 restart coreply
```

---

## Performance Metrics

| Metric | Value |
|--------|-------|
| Main Bundle (gzipped) | 397.68 KB |
| CSS (gzipped) | 181.88 KB |
| Build Time | 10.54s |
| Modules Transformed | 2,403 |
| PWA Precache | 52 entries (1.6 MB) |
| Mobile-First | ✓ Yes |
| Dark Mode | ✓ Yes |
| PWA Installable | ✓ Yes |

---

## Post-Deployment Checklist

- [ ] Run `pm2 status` - app running?
- [ ] Open http://179.197.241.174 - loads?
- [ ] Test login with valid credentials
- [ ] Create a workspace (WorkspacesScreen)
- [ ] Check Unified Inbox (UnifiedInboxScreen)
- [ ] Test dark mode toggle
- [ ] Install PWA on mobile (should prompt)
- [ ] Check browser console for errors
- [ ] Test on mobile (responsive design)

---

## Support & Troubleshooting

### App won't start
```bash
pm2 logs coreply  # Check logs
pm2 restart coreply
```

### Port 3000 already in use
```bash
lsof -i :3000
kill -9 <PID>
```

### SSL certificate issues (first deploy)
```bash
# Generate self-signed cert (for demo)
bash deploy/fix-ssl.sh

# For production, use Let's Encrypt in server-setup.sh
```

### Out of memory during npm install
```bash
npm ci --prefer-offline  # Use ci instead of install
```

---

## Next Steps

After successful deployment:

1. **Configure Email**: Update Supabase email provider for password resets
2. **Add Analytics**: PostHog integration ready (check posthog-js in package.json)
3. **Monitor**: Set up PM2+ or New Relic for production monitoring
4. **DNS**: Point coreply.my to 179.197.241.174 A record
5. **SSL**: Upgrade from self-signed to Let's Encrypt for production

---

**Questions?** Check logs with `pm2 logs coreply` or review server setup script in `/deploy/server-setup.sh`

✨ **Coreply Premium Mobile App - Live!** ✨
