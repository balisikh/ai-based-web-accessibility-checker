# Accessibility Scan Results Log

**Product:** Lumen Accessibility Checker  
**Purpose:** Record whether each **website** passed or failed based on automated accessibility findings (not whether the Lumen tool itself worked).  
**App:** http://localhost:4376  
**Batch status:** **28** websites logged.  
**Snapshot resync:** Full live batch re-scan **2026-12-08**. **27/28** sites scanned live; **1** kept its previous score. Counts match `/batch`: **10 pass / 18 fail**.

---

## Pass / Fail rule (website)

| Result | Rule |
|--------|------|
| **Pass** | Score **≥ 85** (Strong) **and** Critical issues **= 0** |
| **Fail** | Score **< 85** **or** Critical issues **≥ 1** |

Notes:
- This is an **automated axe** outcome only — not a legal WCAG certificate.
- Large sites can change day to day; re-scan if needed.
- Tool health (checklist/export working) is tracked separately in `TEST_PLAN.md`.
- Scans are **unauthenticated** unless noted; Google Mail/Docs often hit sign-in or product shells, not logged-in apps.

---

## Summary count

| Metric | Count |
|--------|------:|
| Websites tested | **28** |
| **Passed** | **10** (36%) |
| **Passed (0 issues)** | **5** |
| **Passed (with issues)** | **5** |
| **Failed** | **18** (64%) |

### Severity totals (all 28 scans)

| Critical | Serious | Moderate | Minor | Total issues |
|---------:|--------:|---------:|------:|-------------:|
| 121 | 34 | 199 | 27 | 381 |

### Quick list

| Result | Websites |
|--------|----------|
| **Pass** | Google UK, YouTube, BBC iPlayer, BBC News, Disney+ UK, GitHub balisikh, Google Maps, eBay UK, Lidl UK, Wikipedia (en Main Page) |
| **Fail** | BBC Weather Southall, ChatGPT, Spotify Web Player, Google Mail (Gmail), Google Docs, Google Sheets, Google Slides, Yahoo, Amazon UK, Netflix UK, ITVX, Channel 4, Channel 5, Tesco, Iceland, example.com, W3C bad demo, W3Schools |

---

## Results table

| # | Website | URL | Score | Critical | Serious | Moderate | Minor | Total issues | Website result | Date | Notes |
|--:|---------|-----|------:|---------:|--------:|---------:|------:|-------------:|----------------|------|-------|
| 1 | Google UK | https://www.google.co.uk/ | 100 | 0 | 0 | 0 | 0 | 0 | **Pass** | 2026-12-08 |  |
| 2 | YouTube | https://www.youtube.com/ | 100 | 0 | 0 | 0 | 0 | 0 | **Pass** | 2026-12-08 |  |
| 3 | BBC Weather Southall | https://www.bbc.co.uk/weather/2637490 | 0 | 1 | 14 | 3 | 0 | 18 | **Fail** | 2026-12-08 |  |
| 4 | BBC iPlayer | https://www.bbc.co.uk/iplayer | 86 | 0 | 0 | 2 | 0 | 2 | **Pass** | 2026-12-08 |  |
| 5 | BBC News | https://www.bbc.co.uk/news | 100 | 0 | 0 | 0 | 0 | 0 | **Pass** | 2026-12-08 |  |
| 6 | Disney+ UK | https://www.disneyplus.com/en-gb | 91 | 0 | 0 | 0 | 3 | 3 | **Pass** | 2026-12-08 |  |
| 7 | GitHub balisikh | https://github.com/balisikh | 100 | 0 | 0 | 0 | 0 | 0 | **Pass** | 2026-12-08 | Profile page |
| 8 | ChatGPT | https://chatgpt.com | 65 | 1 | 0 | 1 | 1 | 3 | **Fail** | 2026-12-08 |  |
| 9 | Spotify Web Player | https://open.spotify.com/ | 0 | 80 | 0 | 2 | 18 | 100 | **Fail** | 2026-12-08 | Re-scan: app shell / login — confirm in UI |
| 10 | Google Maps | https://www.google.com/maps | 100 | 0 | 0 | 0 | 0 | 0 | **Pass** | 2026-12-08 |  |
| 11 | Google Mail (Gmail) | https://mail.google.com | 33 | 1 | 0 | 6 | 0 | 7 | **Fail** | 2026-12-08 | Sign-in surface |
| 12 | Google Docs | https://docs.google.com | 33 | 1 | 0 | 6 | 0 | 7 | **Fail** | 2026-12-08 |  |
| 13 | Google Sheets | https://sheets.google.com | 33 | 1 | 0 | 6 | 0 | 7 | **Fail** | 2026-12-08 |  |
| 14 | Google Slides | https://slides.google.com | 33 | 1 | 0 | 6 | 0 | 7 | **Fail** | 2026-12-08 |  |
| 15 | Yahoo | https://www.yahoo.com | 68 | 0 | 1 | 2 | 1 | 4 | **Fail** | 2026-12-08 |  |
| 16 | Amazon UK | https://www.amazon.co.uk | 65 | 0 | 0 | 5 | 0 | 5 | **Fail** | 2026-12-08 | Re-scan when page loads cleanly (avoid bot shell); rescan 2026-07-30 failed — kept prior snapshot; rescan 2026-12-07 failed — kept prior snapshot; rescan 2026-12-08 failed — kept prior snapshot; rescan 2026-12-08 failed — kept prior snapshot |
| 17 | eBay UK | https://www.ebay.co.uk | 93 | 0 | 0 | 1 | 0 | 1 | **Pass** | 2026-12-08 |  |
| 18 | Netflix UK | https://www.netflix.com/gb/ | 0 | 0 | 0 | 17 | 0 | 17 | **Fail** | 2026-12-08 |  |
| 19 | ITVX | https://www.itv.com/watch | 79 | 0 | 0 | 3 | 0 | 3 | **Fail** | 2026-12-08 |  |
| 20 | Channel 4 | https://www.channel4.com/ | 68 | 0 | 1 | 2 | 1 | 4 | **Fail** | 2026-12-08 |  |
| 21 | Channel 5 | https://www.channel5.com/ | 79 | 0 | 0 | 3 | 0 | 3 | **Fail** | 2026-12-08 |  |
| 22 | Lidl UK | https://www.lidl.co.uk/ | 93 | 0 | 0 | 1 | 0 | 1 | **Pass** | 2026-12-08 |  |
| 23 | Tesco | https://www.tesco.com/ | 57 | 0 | 1 | 4 | 0 | 5 | **Fail** | 2026-12-08 |  |
| 24 | Iceland | https://www.iceland.co.uk/ | 57 | 0 | 1 | 4 | 0 | 5 | **Fail** | 2026-12-08 |  |
| 25 | Wikipedia (en Main Page) | https://en.wikipedia.org/wiki/Main_Page | 91 | 0 | 0 | 0 | 3 | 3 | **Pass** | 2026-12-08 |  |
| 26 | example.com | https://example.com/ | 37 | 0 | 0 | 9 | 0 | 9 | **Fail** | 2026-12-08 |  |
| 27 | W3C bad demo | https://www.w3.org/WAI/demos/bad/before/home.html | 0 | 34 | 10 | 23 | 0 | 67 | **Fail** | 2026-12-08 |  |
| 28 | W3Schools | https://www.w3schools.com/ | 0 | 1 | 6 | 93 | 0 | 100 | **Fail** | 2026-12-08 |  |

**Verification:** Snapshot **2026-12-08** (`27/28` scanned live). The batch page and this log use the same scores.

---

## Why recorded sites passed or failed

Synced to rescan **2026-12-08**. Pass = score ≥ 85 and critical = 0.

### Google UK — Pass
- Score 100, 0 critical, 0 serious, 0 moderate, 0 minor (0 issues). Met Pass rule (score ≥ 85 and critical = 0).

### YouTube — Pass
- Score 100, 0 critical, 0 serious, 0 moderate, 0 minor (0 issues). Met Pass rule (score ≥ 85 and critical = 0).

### BBC Weather Southall — Fail
- Score 0, 1 critical, 14 serious, 3 moderate, 0 minor (18 issues). Fail: critical ≥ 1.

### BBC iPlayer — Pass
- Score 86, 0 critical, 0 serious, 2 moderate, 0 minor (2 issues). Met Pass rule (score ≥ 85 and critical = 0).

### BBC News — Pass
- Score 100, 0 critical, 0 serious, 0 moderate, 0 minor (0 issues). Met Pass rule (score ≥ 85 and critical = 0).

### Disney+ UK — Pass
- Score 91, 0 critical, 0 serious, 0 moderate, 3 minor (3 issues). Met Pass rule (score ≥ 85 and critical = 0).

### GitHub balisikh — Pass
- Score 100, 0 critical, 0 serious, 0 moderate, 0 minor (0 issues). Met Pass rule (score ≥ 85 and critical = 0).

### ChatGPT — Fail
- Score 65, 1 critical, 0 serious, 1 moderate, 1 minor (3 issues). Fail: critical ≥ 1.

### Spotify Web Player — Fail
- Score 0, 80 critical, 0 serious, 2 moderate, 18 minor (100 issues). Fail: critical ≥ 1.

### Google Maps — Pass
- Score 100, 0 critical, 0 serious, 0 moderate, 0 minor (0 issues). Met Pass rule (score ≥ 85 and critical = 0).

### Google Mail (Gmail) — Fail
- Score 33, 1 critical, 0 serious, 6 moderate, 0 minor (7 issues). Fail: critical ≥ 1.

### Google Docs — Fail
- Score 33, 1 critical, 0 serious, 6 moderate, 0 minor (7 issues). Fail: critical ≥ 1.

### Google Sheets — Fail
- Score 33, 1 critical, 0 serious, 6 moderate, 0 minor (7 issues). Fail: critical ≥ 1.

### Google Slides — Fail
- Score 33, 1 critical, 0 serious, 6 moderate, 0 minor (7 issues). Fail: critical ≥ 1.

### Yahoo — Fail
- Score 68, 0 critical, 1 serious, 2 moderate, 1 minor (4 issues). Fail: score < 85.

### Amazon UK — Fail
- Score 65, 0 critical, 0 serious, 5 moderate, 0 minor (5 issues). Fail: score < 85.

### eBay UK — Pass
- Score 93, 0 critical, 0 serious, 1 moderate, 0 minor (1 issues). Met Pass rule (score ≥ 85 and critical = 0).

### Netflix UK — Fail
- Score 0, 0 critical, 0 serious, 17 moderate, 0 minor (17 issues). Fail: score < 85.

### ITVX — Fail
- Score 79, 0 critical, 0 serious, 3 moderate, 0 minor (3 issues). Fail: score < 85.

### Channel 4 — Fail
- Score 68, 0 critical, 1 serious, 2 moderate, 1 minor (4 issues). Fail: score < 85.

### Channel 5 — Fail
- Score 79, 0 critical, 0 serious, 3 moderate, 0 minor (3 issues). Fail: score < 85.

### Lidl UK — Pass
- Score 93, 0 critical, 0 serious, 1 moderate, 0 minor (1 issues). Met Pass rule (score ≥ 85 and critical = 0).

### Tesco — Fail
- Score 57, 0 critical, 1 serious, 4 moderate, 0 minor (5 issues). Fail: score < 85.

### Iceland — Fail
- Score 57, 0 critical, 1 serious, 4 moderate, 0 minor (5 issues). Fail: score < 85.

### Wikipedia (en Main Page) — Pass
- Score 91, 0 critical, 0 serious, 0 moderate, 3 minor (3 issues). Met Pass rule (score ≥ 85 and critical = 0).

### example.com — Fail
- Score 37, 0 critical, 0 serious, 9 moderate, 0 minor (9 issues). Fail: score < 85.

### W3C bad demo — Fail
- Score 0, 34 critical, 10 serious, 23 moderate, 0 minor (67 issues). Fail: critical ≥ 1.

### W3Schools — Fail
- Score 0, 1 critical, 6 serious, 93 moderate, 0 minor (100 issues). Fail: critical ≥ 1.

---

## Batch status

**28** sites logged (**10 Pass / 18 Fail**) on **2026-12-08**.
