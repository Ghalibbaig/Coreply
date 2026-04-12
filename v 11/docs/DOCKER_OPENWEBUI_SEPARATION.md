# Docker + OpenWebUI Separation Plan

Goal: Keep OpenWebUI/local LLM running without breaking Coreply production traffic.

## Current Risk

- If Docker Traefik binds `:80/:443` and serves default cert, Coreply shows TLS errors and 404.

## Recommended Architecture

- Coreply: non-Docker runtime via `nginx + PM2` on host.
- OpenWebUI/local LLM: Docker on alternate ports or dedicated subdomain behind controlled reverse proxy.

## Safe Option A (fastest)

Run OpenWebUI on high host port only and do not publish 80/443 from Docker.

- Example published port: `32768:8080`
- Access OpenWebUI via `http://SERVER_IP:32768`
- Keep Coreply domain on nginx only.

## Safe Option B (subdomain)

Expose OpenWebUI on a separate subdomain like `llm.coreply.my` via nginx reverse proxy.

- Nginx handles TLS for both domains.
- OpenWebUI stays on internal high port.

## Mandatory Checks After Any Docker Change

```bash
# ensure nginx owns 80/443 for coreply
ss -ltnp | grep -E ':80|:443'

# check cert served for coreply.my
echo | openssl s_client -connect coreply.my:443 -servername coreply.my 2>/dev/null | openssl x509 -noout -issuer -subject -dates

# app checks
curl -Ik https://coreply.my/
curl -s https://coreply.my/api/health
```

## If Traefik breaks Coreply again

```bash
# stop Traefik from reclaiming 80/443
docker update --restart=no traefik-traefik-1
docker stop traefik-traefik-1

# restore nginx
nginx -t && systemctl restart nginx
```

## Operational Guidance

- Keep Docker projects for AI tooling isolated from production web edge.
- If you need Traefik long-term, do a planned migration where Traefik routes Coreply explicitly and serves valid Let's Encrypt certs for `coreply.my`.
- Until then, prefer nginx as single public edge owner.
