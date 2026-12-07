# Vercel: match localhost (`web/` on port 4376)

**Live URL:** https://ai-based-web-accessibility-checker.vercel.app/

**Production project:** Vercel project **`ai-based-web-accessibility-checker-jjq5`** (Root Directory **`web`**) serves the main `*.vercel.app` domain. The older **`ai-based-web-accessibility-checker`** project had empty deploys (~100ms, 404); do not re-attach the domain there without fixing builds first.

**Local URL:** http://localhost:4376 (from `cd web && npm run build && npm run start`)

The app code lives only in **`web/`**. Vercel must build **that folder**, not the repo root (which is docs + markdown only).

---

## Symptom: `404 NOT_FOUND` (plain Vercel text)

| Build log pattern | Meaning |
|-------------------|--------|
| **~80ms** “Build Completed”, **no** `npm ci`, **no** route table | Wrong output — not Lumen (production will 404). |
| **~1–3 min**, `Detected Next.js`, route list with `/`, `/batch`, `/api/health` | Correct — should match localhost. |

Also fixed in code: `maxDuration` on `/api/batch/refresh` must be **≤ 300** on Hobby (was 900 and failed deploys).

---

## Path A — Dashboard (main project `ai-based-web-accessibility-checker`)

1. [Project → Settings → Build and Deployment](https://vercel.com/baljinder-singh/ai-based-web-accessibility-checker/settings)

   | Setting | Value |
   |---------|--------|
   | **Root Directory** | **`web`** |
   | **Framework Preset** | **Next.js** |
   | **Output Directory** | *(empty)* |
   | **Install Command** | `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci` |
   | **Build Command** | `npm run build` |
   | **Node.js** | **22.x** |

2. **Save** → **Deployments** → **Redeploy** → **Clear build cache**.

3. **Settings → Deployment Protection** → **Off** for Production.

4. **One Git connection:** disconnect or delete duplicate **`ai-based-web-accessibility-checker-jjq5`** (same repo, confuses deploys).

5. Verify: https://ai-based-web-accessibility-checker.vercel.app/api/health →  
   `{"ok":true,"service":"lumen-accessibility-checker",...}`

If logs stay **~80ms**, use **Path B** or **Path C** below.

---

## Path B — GitHub Actions deploy (recommended if Git deploy stays empty)

Workflow: [`.github/workflows/vercel-deploy.yml`](./.github/workflows/vercel-deploy.yml)

**GitHub → Repository → Settings → Secrets → Actions:**

| Secret | Where to get it |
|--------|------------------|
| `VERCEL_TOKEN` | [Vercel account tokens](https://vercel.com/account/tokens) |
| `VERCEL_ORG_ID` | Main project → Settings → General → **Team / Personal ID** (or `team_…` from `.vercel/project.json`) |
| `VERCEL_PROJECT_ID` | Main project → Settings → General → **Project ID** (`prj_…` for **`ai-based-web-accessibility-checker`**, not jjq5) |

Then: **Actions → Vercel production → Run workflow**, or push a change under `web/`.

Optional: Vercel **Settings → Git** → pause auto-deploy on push if only the Action should deploy.

---

## Path C — Re-import project (if main project is stuck)

1. Note env vars from the old project.
2. **Delete** project `ai-based-web-accessibility-checker` (not the GitHub repo).
3. **Add New → Project** → import `balisikh/ai-based-web-accessibility-checker`.
4. Set **Root Directory = `web`** **before** first deploy.
5. Framework **Next.js**, Node **22**, install command as in Path A.
6. Attach domain `ai-based-web-accessibility-checker.vercel.app`.

---

## Git / repo rules

- Config file: [`web/vercel.json`](./web/vercel.json) only — **no** repo-root `vercel.json`.
- Do **not** set Root Directory to `.` on Vercel.

## Production env vars

| Variable | Value |
|----------|--------|
| `NEXT_PUBLIC_SITE_URL` | `https://ai-based-web-accessibility-checker.vercel.app` |
| `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` | `1` |

Live Playwright scans: hybrid worker in [`web/DEPLOY.md`](./web/DEPLOY.md).

More detail: [`web/DEPLOY.md`](./web/DEPLOY.md#vercel-fix-404-not_found-on-every-route).