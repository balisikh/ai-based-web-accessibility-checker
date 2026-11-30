# Vercel: fix `404 NOT_FOUND` on every route

Your live URL is **https://ai-based-web-accessibility-checker.vercel.app/**.

The Next.js app is only in **`web/`**. If Vercel’s **Root Directory** is the repository root (`.`), it deploys **markdown and docs as a static site** — not Lumen. Every app route returns **`404 NOT_FOUND`** (`X-Vercel-Error: NOT_FOUND`).

## Do this once (dashboard)

1. Open [Vercel Dashboard](https://vercel.com) → project **`ai-based-web-accessibility-checker`**.
2. **Settings → Build and Deployment**
3. Set:

   | Setting | Value |
   |---------|--------|
   | **Root Directory** | **`web`** |
   | **Framework Preset** | **Next.js** |
   | **Output Directory** | *(leave empty)* |
   | **Install Command** | *(default, or from `web/vercel.json`)* |
   | **Build Command** | `npm run build` |
   | **Node.js Version** | **22.x** (match `web/package.json`) |

4. **Save**, then **Deployments → Redeploy** latest `main` → **Clear build cache**.

5. **Settings → Deployment Protection** → turn **Off** for Production (so visitors are not blocked).

## How to know it worked

Open **`/api/health`** on the live URL. You should get JSON like:

```json
{ "ok": true, "service": "lumen-accessibility-checker", ... }
```

Build logs must show **Detected Next.js**, routes such as `/`, `/batch`, `/api/health`, and a build longer than a few seconds.

## Repo safety net

If Root Directory is still **`.`** by mistake, the root [`vercel.json`](./vercel.json) tells Vercel to build **`web/package.json`** with `@vercel/next` instead of publishing static markdown.

**Preferred:** Root Directory = **`web`** so only [`web/vercel.json`](./web/vercel.json) applies.

## Environment (production)

Set in Vercel → **Settings → Environment Variables**:

| Variable | Value |
|----------|--------|
| `NEXT_PUBLIC_SITE_URL` | `https://ai-based-web-accessibility-checker.vercel.app` |
| `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` | `1` (builds) |

Live Playwright scans on Vercel need the hybrid worker setup in [`web/DEPLOY.md`](./web/DEPLOY.md).

## Delete duplicate project

If you have **`ai-based-web-accessibility-checker-jjq5`**, delete it so the domain is only on the main project.

More detail: [`web/DEPLOY.md`](./web/DEPLOY.md#vercel-fix-404-not_found-on-every-route).