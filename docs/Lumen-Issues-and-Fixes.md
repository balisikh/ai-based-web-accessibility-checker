# Lumen — Issues and Fixes

Issues found while building and running Lumen, and the fix for each one, from the first live-site failure through the shared scan on **8 December 2026**.

Local app: http://127.0.0.1:4376  
Live site: https://ai-based-web-accessibility-checker.vercel.app  
Product guide: `docs/Lumen-Portfolio-Documentation.pdf`

> Each item states what broke, why, and what was changed. The current batch record is **8 December 2026**: **10 pass / 18 fail**, **381** issues, **27 of 28** sites scanned live.

---

## 1. The live address returned 404

- **Issue:** Opening the public Vercel address did not show Lumen. The response was a 404, or a deploy that finished in about a second and served nothing useful.
- **Why:** Two Vercel projects were building the same repository. The empty project at the repository root was not the Next.js app. A root `vercel.json` sent the build to that empty project.
- **Fix:** The live domain stays on the project that actually contains the app. The Next.js app is built only from the `web` folder. The root `vercel.json` was removed. Deploys that finish in a couple of seconds and are not the `web` app are ignored.

## 2. Vercel installs failed while downloading a browser

- **Issue:** Production builds failed during `npm ci` because Playwright tried to download a full browser.
- **Why:** The live site does not use that downloaded browser. The scan browser is supplied separately.
- **Fix:** The Vercel install command sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`.

## 3. The deploy was rejected for running too long

- **Issue:** Vercel refused the project configuration because a serverless function asked for more than the plan allows.
- **Why:** The Hobby plan caps a function at **300 seconds**.
- **Fix:** Scan routes stay at `maxDuration` **300**. Function memory was not increased.

## 4. The live database could not keep a file

- **Issue:** Saving scan data on Vercel failed or disappeared on the next request.
- **Why:** The serverless disk is read-only except for `/tmp`, and `/tmp` belongs to one running server only.
- **Fix:** On Vercel, PGlite uses `/tmp/lumen-pg`. That keeps one server working. It is not the store other visitors read. The shared result is issue 15.

## 5. The live scan had no browser files

- **Issue:** **Run a live scan** on the live site could not start Chromium.
- **Why:** The serverless function did not include the `@sparticuz/chromium` files it needed at runtime.
- **Fix:** Those browser files are traced into the scan routes. Chromium is used only when `VERCEL` is set. Localhost still uses the Chrome installed on the machine.

## 6. One slow site was scanned twice

- **Issue:** A site that was still running got picked up again, so the batch did extra work and the count was wrong.
- **Why:** A cut-off request and a follow-up request both treated the same site as unfinished.
- **Fix:** A site is finished only when that run reports an outcome for it. A follow-up scans the sites that still have no outcome.

## 7. A browser that would not close stalled the batch

- **Issue:** The scan stopped advancing because closing one site’s page never returned.
- **Why:** Waiting for `page.close()` blocked the rest of the 28 sites.
- **Fix:** The site timeout fires even if the page is still closing, and closing the browser context is capped at about two seconds. The batch moves on. That site keeps its previous score.

## 8. An old “running” scan blocked the next one

- **Issue:** Pressing **Run a live scan** again said a scan was already running, even though nothing was happening.
- **Why:** If the host killed the function, the in-memory job could stay marked running.
- **Fix:** A running mark with no active work, or older than about **290 seconds**, is cleared so a new scan can start.

## 9. The host cut the scan off before all 28 sites

- **Issue:** The live scan stopped part way through. The page could show a count such as 24 of 28 and then a “finished” message for only those sites.
- **Why:** One serverless request cannot run for longer than five minutes. Early versions also ended the run when the first request stopped, and an older page script printed “Rescan finished. N of 28 sites were checked.”
- **Fix:** The 28 sites are split into **four groups**. Each group has its own browser and checks **two** sites at a time. If one server is already scanning, it returns **409** and the page tries another. Groups that are cut off are continued. Sites that already finished are not scanned again. A run that already has an outcome for every site does not start another full pass.

## 10. Copying localhost speed made the live scan stick at zero

- **Issue:** Making the live scan use the same settings as localhost (four pages at once, 20 seconds per site) did not make it faster. The count stayed at 0, or the host ended the run.
- **Why:** The live browser runs as one process. Four pages in that process stalled it. Longer site limits used up the five-minute host cutoff.
- **Fix:** Those localhost settings were not kept on Vercel. The live scan stays at two sites at a time, **12 seconds** per site, in four groups. Localhost stays at four sites at a time, **20 seconds** per site, with Chrome already installed and no host cutoff.

## 11. The page looked stuck while the browser was opening

- **Issue:** After pressing the button, the page did not show which site was being scanned. It looked idle while Chromium was still starting.
- **Why:** The first progress event had no site name yet.
- **Fix:** That stage now says the scan browser is opening, **0 of 28** finished. Later lines name the site and the number finished. The button and a progress bar show the same count. The row being scanned is highlighted.

## 12. The batch page restore failed CI

- **Issue:** A build failed lint on the batch page after it started remembering the scan in the browser.
- **Why:** Saving the snapshot updated React state inside an effect, which the project’s lint rule rejects.
- **Fix:** The page reads the saved snapshot with `useSyncExternalStore` instead of setting state in that effect.

## 13. The page still said 30 November and 8 pass / 20 fail

- **Issue:** The live batch was **10 pass / 18 fail** from **8 December**, but several places still described an older scan.
- **Why:** The resync line, the search-result text, the backup list, `TEST_RESULTS.md`, `TEST_PLAN.md`, and the portfolio notes had not been rewritten when the 8 December scan was saved.
- **Fix:** Those records were set to **2026-12-08**, **10 pass / 18 fail**, **381** issues, **27 of 28** scanned live. YouTube is a clean pass. example.com is a fail (score 37). Amazon UK still records that its rescans failed and its previous score was kept.
- **Also fixed:** The batch introduction had lost the space before **Run a live scan**, so it read as “snapshot).Run”. The space was put back.

## 14. A thinner saved scan covered the real results

- **Issue:** The live page in one browser showed **9 pass / 19 fail**, **386** issues, and “18 of 28 scanned”, while the server still had the full 8 December record.
- **Why:** That browser had stored an earlier run that finished fewer sites. The page preferred any saved run from the same date, even when it was worse.
- **Fix:** A saved browser run replaces the shared record only when it accounts for all 28 sites and scans at least as many sites successfully. On the same day, a tie keeps the shared snapshot. A thinner run is removed on reload. The page still updates while a scan is in progress.

## 15. A finished live scan was visible in only one browser

- **Issue:** Pressing **Run a live scan** on the public site updated the browser that pressed the button. Another visitor still saw the committed 8 December snapshot.
- **Why:** The finished rows were stored in that browser and in `/tmp` on the one server that ran the scan. There was no shared database, so the next server had nothing to read.
- **Fix:** A private Blob store is connected to the live project. Each group writes the sites it finished. When all **28** sites have an outcome, that result is stored for every visitor. Health on the live site reports `batchStore: shared`. Until a new full scan finishes, the page still shows the 8 December record. Localhost keeps its own copy and does not overwrite the live site. `TEST_RESULTS.md` still changes only when a new run is written into the project.

## 16. Local pages appeared as plain text

- **Issue:** During local testing the app briefly showed unstyled text, with navigation labels run together.
- **Why:** The design was still there. A stale `.next` build failed to load the CSS file.
- **Fix:** Dev and build use webpack. Rebuilding and confirming the CSS file returns **200** restored the styled pages.

## 17. What was considered and not adopted

- **One-minute live scan:** Shortening the 12-second site limit would finish the clock sooner and leave slow sites on their old scores. The five-minute figure is the host maximum, not the target time. It was left in place.
- **Whole-site crawl:** Following every link on a website and scanning those pages was not required. The checker scans one address. The batch scans 28 fixed pages.
- **Accounts and sign-in:** Not required for this version. The app stays usable without a login.
- **A separate always-on Chrome worker:** That is the way to bring the live button closer to localhost speed. It was not required to make the current checker and the shared 8 December record work.

---

## Where things stand

- Localhost and the live site both show the **8 December** batch: **28** tested, **10 pass**, **18 fail**, **381** issues, **27 of 28** scanned live.
- **Run a live scan** is on the batch page in both places. One URL belongs on **Checker**.
- A finished 28-site scan on the live site is stored for the next visitor.
- The product guide, with the feature list and screenshots, is `docs/Lumen-Portfolio-Documentation.pdf`.

*Assistive findings only. This is not a legal accessibility certificate.*
