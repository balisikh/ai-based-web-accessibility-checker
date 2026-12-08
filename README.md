# Lumen — Scan any public page for WCAG accessibility issues, with optional AI fix guidance

[![CI status](https://github.com/balisikh/ai-based-web-accessibility-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/balisikh/ai-based-web-accessibility-checker/actions/workflows/ci.yml)

Built with Playwright + axe-core · JSON & PDF export · Batch dashboard

**Live product UI brand:** Lumen  
**App code:** [`web/`](./web)  
**Repository:** [github.com/balisikh/ai-based-web-accessibility-checker](https://github.com/balisikh/ai-based-web-accessibility-checker)  
**Live (Vercel):** [ai-based-web-accessibility-checker.vercel.app](https://ai-based-web-accessibility-checker.vercel.app/) — must build from **`web/`** like localhost (`cd web && npm run start` → port **4376**). Setup: [`VERCEL.md`](./VERCEL.md).

> Assistive findings only — this tool is **not** a legal accessibility certificate or formal conformance audit.

---

## Demo (screenshots)

Run locally: `cd web && npm run dev` → [http://localhost:4376](http://localhost:4376)

| Home (scan URL) | Batch results (28 sites) | Results (sample layout) |
|-----------------|--------------------------|-------------------------|
| ![Lumen home — accessibility checker](docs/screenshots/home-desktop.png) | ![Website batch pass/fail dashboard](docs/screenshots/batch-desktop.png) | ![Scan results with score and issues](docs/screenshots/results-desktop.png) |

**Mobile (390px)**

![Lumen home on a phone-width viewport](docs/screenshots/home-mobile.png)

### Refresh screenshots

With the app running on port **4376**:

```bash
cd web
npx playwright install chromium   # once
npm run screenshots
```

Files are written to [`docs/screenshots/`](docs/screenshots/). See [`docs/screenshots/README.md`](docs/screenshots/README.md) for manual capture tips.

---

## What it does

1. You paste a public website URL  
2. Lumen opens the page in a headless browser (Chrome via Playwright)  
3. **axe-core** checks WCAG A/AA-oriented rules  
4. You get a **score**, severity breakdown, and issue details  
5. Optionally, **AI tips** explain top issues and suggest fixes  
6. Export a **JSON** report  

---

## Features (current MVP)

| Area | Status |
|------|--------|
| Scan UI (home → progress → results) | Done |
| Live Playwright + axe-core analysis | Done |
| URL validation + SSRF protections | Done |
| Per-IP rate limiting | Done |
| Persistence (Postgres or local PGlite) | Done |
| JSON export | Done |
| PDF export (scan report) | Done |
| Optional AI enrichment | Done |
| Anonymous use (no login) | Done |
| Accounts / multi-page crawl | Not yet |
| **Deploy (production host)** | **Docker + CD in repo** — wire host, Postgres, secrets ([`web/DEPLOY.md`](./web/DEPLOY.md)) |

---

## Quick start

### Requirements

- **Node.js 22+** (CI uses 22; 20+ may still work locally)
- **Google Chrome** installed (used for live page scans)
- npm

### Install & run

```bash
cd web
npm install
cp .env.example .env.local   # optional — edit as needed
npm run dev
```

Open **http://localhost:4376**

#### Windows (PowerShell) note

If `npm install` fails because drive C: is full, point the cache elsewhere:

```powershell
npm install --cache "D:\npm-cache"
```

#### Demo mode (no Chrome / no live fetch)

```powershell
$env:USE_DEMO_SCAN="1"
npm run dev
```

```bash
USE_DEMO_SCAN=1 npm run dev
```

---

## How to use

In-app copy (do not duplicate here):

| Section | Source |
|---------|--------|
| **How to use Lumen** (5 steps) | [`web/src/lib/how-to-use.ts`](./web/src/lib/how-to-use.ts) |
| **Common questions** (10 FAQs) | [`web/src/lib/home-faqs.ts`](./web/src/lib/home-faqs.ts) |
| Shared labels, Pass/Fail rule, disclaimers | [`web/src/lib/product-copy.ts`](./web/src/lib/product-copy.ts) |

Run locally: `cd web && npm run dev` → [http://localhost:4376](http://localhost:4376). CI runs `npm run validate:copy` to keep README free of duplicated step/FAQ text.

---

## Common questions

Expand **Common questions** on the home page under *How Lumen checks a page*. Full copy is only in [`web/src/lib/home-faqs.ts`](./web/src/lib/home-faqs.ts). When you deploy, replace localhost links in **Demo** with your live URL.

---

## Optional configuration

Copy [`web/.env.example`](./web/.env.example) to `web/.env.local`:

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Use real Postgres. If unset, local **PGlite** files are used under `web/data/lumen-pg` |
| `RATE_LIMIT_MAX` | Max scans per IP per window (default `5`) |
| `RATE_LIMIT_WINDOW_MS` | Window length in ms (default `60000`) |
| `AI_API_KEY` or `OPENAI_API_KEY` | Enable AI tips for top issues |
| `AI_MODEL` | Model name (default `gpt-4o-mini`) |
| `AI_MAX_ISSUES` | How many top issues to enrich (default `5`) |
| `USE_DEMO_SCAN=1` | Sample findings instead of live Playwright/axe |
| `SCAN_WORKER_URL` | **Vercel UI host:** origin of Docker scan worker (see [`web/DEPLOY.md`](./web/DEPLOY.md#vercel-ui--docker-scan-worker-hybrid)) |
| `SCAN_WORKER_SECRET` | Shared secret between Vercel and worker (`Authorization: Bearer …`) |
| `NEXT_PUBLIC_SITE_URL` | Public deploy URL for SEO (canonical, sitemap, Open Graph) |

Full details: [`web/README.md`](./web/README.md) · SEO: [`web/DEPLOY.md`](./web/DEPLOY.md#seo-search-visibility)

---

## Continuous integration (GitHub Actions)

[![CI status](https://github.com/balisikh/ai-based-web-accessibility-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/balisikh/ai-based-web-accessibility-checker/actions/workflows/ci.yml)

On every push and pull request to **`main`**, [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs:

| Job | What it checks |
|-----|----------------|
| **web** | `npm ci` → ESLint → script typecheck → **batch snapshot validation** → `next build` |
| **responsive-viewport** | Viewport overflow on `/`, `/batch`, `/fixtures/results` (Playwright; no live URL scan in CI) |

Run the same checks locally:

```bash
cd web
npm run ci              # lint + typecheck:scripts + validate:copy + validate:batch + build
npm run validate:copy   # README must not duplicate in-app copy
npm run validate:batch  # snapshot only
npm run batch:sync      # manual full live rescan + update snapshot file
npm run smoke:scan      # local/manual live axe scan (not run in CI)
```

**Scheduled batch rescan** (separate from push CI): [`.github/workflows/batch-rescan.yml`](.github/workflows/batch-rescan.yml) — weekly Sunday 04:00 UTC + manual **workflow_dispatch**; runs `batch:sync` and commits [`website-batch-results.ts`](./web/src/lib/website-batch-results.ts) when scores change.

**Run a live scan** on `/batch` rescans all 28 sites on that page. It is on for localhost. On the live site, leave `BATCH_REFRESH_ENABLED` unset. Read-only status: `GET /api/batch/snapshot`. The current record is **2026-12-08**, **10 pass / 18 fail**. Details: [`web/README.md`](./web/README.md#updating-the-batch-snapshot-latest-live-rescan-date).

---

## Continuous deployment (CD)

After **CI passes on `main`**, [`.github/workflows/cd.yml`](./.github/workflows/cd.yml) builds a Docker image and pushes to **GHCR** (`ghcr.io/<owner>/lumen-web`). Optionally set GitHub secret **`RENDER_DEPLOY_HOOK`** to auto-trigger Render.

Details: [`web/DEPLOY.md`](./web/DEPLOY.md) · image: `ghcr.io/<owner>/<repo>:latest` · local: `docker build -f web/Dockerfile web`

**AI tips locally:** copy [`web/.env.example`](./web/.env.example) to `web/.env.local`, set `OPENAI_API_KEY`, restart `npm run dev`. Never commit `.env.local`.

---

## Stack

- **Frontend / API:** Next.js (React) + TypeScript  
- **Scanner:** Playwright (Chrome) + axe-core  
- **Data:** Postgres or PGlite  
- **AI (optional):** OpenAI-compatible Chat Completions API  

Locked MVP decisions: [`MVP_DECISIONS.md`](./MVP_DECISIONS.md)

---

## Project docs

| Doc | Purpose |
|-----|---------|
| [`PRODUCT_BRIEF.md`](./PRODUCT_BRIEF.md) | Product brief |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | Architecture outline |
| [`MVP_DECISIONS.md`](./MVP_DECISIONS.md) | Locked defaults |
| [`MVP_CHECKLIST.md`](./MVP_CHECKLIST.md) | Build checklist |
| [`WIREFRAMES.md`](./WIREFRAMES.md) | Screen wireframes |
| [`TEST_PLAN.md`](./TEST_PLAN.md) | Manual test plan (multi-site scans) |
| [`TEST_RESULTS.md`](./TEST_RESULTS.md) | Website Pass/Fail results log |
| [`web/README.md`](./web/README.md) | App setup, env, pipeline |
| [`web/src/lib/product-copy.ts`](./web/src/lib/product-copy.ts) | Shared UI labels, Pass/Fail rule, disclaimers |
| [`web/src/lib/how-to-use.ts`](./web/src/lib/how-to-use.ts) | How to use Lumen (in-app steps) |
| [`web/src/lib/home-faqs.ts`](./web/src/lib/home-faqs.ts) | Common questions (in-app FAQs) |
| [`web/src/lib/seo.ts`](./web/src/lib/seo.ts) | SEO metadata (titles, Open Graph, keywords) |

---

## API (MVP)

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/scans` | Start a scan `{ "url": "https://..." }` |
| `GET` | `/api/scans/:id` | Status, score, summary |
| `GET` | `/api/scans/:id/issues` | Issue list |
| `GET` | `/api/scans/:id/export?format=json` | Download JSON report |
| `GET` | `/api/scans/:id/export?format=pdf` | Download PDF report |
| `GET` | `/api/health` | Health + DB/AI flags |

---

## Roadmap (next)

1. Deploy to a worker-capable host (Chrome/Playwright) — **Docker + CD workflow in repo**; wire host secrets  
2. Accounts + scan history  
3. Multi-page crawl · scheduled batch rescan weekly in [`.github/workflows/batch-rescan.yml`](.github/workflows/batch-rescan.yml)  

---

## Disclaimer

Lumen helps teams find and understand accessibility issues faster. It does **not** replace a professional audit, and results should not be treated as legal proof of WCAG conformance.
