# Deploying marocsphere-partner-dash

The image is built by `.github/workflows/release.yml` and pushed to GHCR. The server only pulls it.

| Branch / tag | Image tags |
|---|---|
| `main` | `test`, `sha-xxxxxxx` |
| `production` | `production`, `latest`, `sha-xxxxxxx` |
| `v*` tag | `<tag>`, `sha-xxxxxxx` |

## Dokploy service

1. Create a **Compose** service, source type **Raw**, and paste `docker-compose.prod.yml`.
2. In the **Environment** tab, set:

   | Variable | Value | Required |
   |---|---|---|
   | `GHCR_OWNER` | the GitHub account that owns the image, lowercase | yes |
   | `PARTNER_DASH_TAG` | `production`, or `sha-xxxxxxx` to pin a build | no (default `production`) |
   | `PARTNER_HOST` | `partner.marocsphere.com` | no |
   | `HSTS_SECONDS` | how long browsers use only https: `86400` (one day) on the preview, left out in production (one year). `0` makes them forget it | no |

   No secret is needed: the app holds none. The API URL, the site URL and the admin URL are in
   `src/environments/environment.prod.ts`, so changing them takes a new image.
3. Nothing to set up for GHCR: the repository and its image are public, so the host pulls
   without a login (checked 2026-12-24).
4. Deploy **without** `--build`.

## DNS

`partner.marocsphere.com` points at the host. If Cloudflare proxies it, set SSL/TLS to
**Full (strict)**. On Flexible, Cloudflare asks over HTTP, Traefik redirects to HTTPS, and the
two loop.

## The API must allow this app

In marocsphere-api's env file:

- `CORS_ALLOWED_ORIGINS` includes `https://partner.marocsphere.com`;
- the session cookie is set for `.marocsphere.com`, so a partner who signs in on the site is
  signed in here too (marocsphere-api `deploy/README.md`).

## Checking a deploy

```sh
curl -s  https://partner.marocsphere.com/healthz                  # ok
curl -sI http://partner.marocsphere.com/ | head -1                  # 301 → https
curl -sI https://partner.marocsphere.com/orders | grep -i cache     # no-cache (the app's page)
curl -sI https://partner.marocsphere.com/chunk-missing.js | head -1 # 404, not the page
curl -sI https://partner.marocsphere.com/ | grep -iE 'security-policy|permissions-policy|strict-transport'
```

## The Content-Security-Policy

`deploy/nginx.conf` sends it with the page. It is **report only** until it was checked on the preview:

1. Deploy the preview, open every page as an artisan and as a guide with the browser's console open
   (photos, the map of the profile, a shipping label), and correct what it reports.
2. Rename `Content-Security-Policy-Report-Only` to `Content-Security-Policy`, deploy the preview, open them again.
3. Only then production.

What it blocks later comes as an error report named `ContentSecurityPolicyViolation`. An address nobody
knows is usually a visitor's browser extension.

## Rolling back

Put the previous `sha-xxxxxxx` (each release run prints its own in the run summary) in
`PARTNER_DASH_TAG` and deploy again.
