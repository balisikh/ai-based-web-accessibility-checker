import type { Browser } from "playwright";
import {
  analyzeUrlWithAxe,
  prepareScanBrowser,
  replaceReservedScanBrowser,
} from "./live-scan";
import { countBySeverity, scoreFromIssues } from "./store";
import {
  getBatchRescanConcurrency,
  getBatchRescanSiteTimeoutMs,
} from "./batch-refresh-config";
import {
  setBatchRefreshProgress,
  type BatchRefreshProgress,
} from "./batch-refresh-job";
import {
  computeBatchSummary,
  getBatchSnapshot,
  type BatchSnapshot,
  type BatchSnapshotMeta,
} from "./batch-snapshot-store";
import type { WebsiteBatchResult } from "./website-batch-results";

type RescanOutcome =
  | { ok: true; row: WebsiteBatchResult }
  | { ok: false; row: WebsiteBatchResult; error: string; retry?: boolean };

async function rescanSite(
  site: WebsiteBatchResult,
  snapshotDate: string,
  timeoutMs: number,
  browser?: Browser,
): Promise<RescanOutcome> {
  try {
    const { issues } = await analyzeUrlWithAxe(
      `batch_refresh_${site.id}`,
      site.url,
      undefined,
      {
        timeoutMs,
        retry: false,
        fast: true,
        browser,
      },
    );
    const counts = countBySeverity(issues);
    const score = scoreFromIssues(issues);
    const totalIssues = issues.length;

    return {
      ok: true,
      row: {
        id: site.id,
        name: site.name,
        url: site.url,
        score,
        critical: counts.critical,
        serious: counts.serious,
        moderate: counts.moderate,
        minor: counts.minor,
        totalIssues,
        date: snapshotDate,
        note: site.note,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const note = site.note
      ? `${site.note}; rescan ${snapshotDate} failed — kept prior snapshot`
      : `Rescan ${snapshotDate} failed (${message.slice(0, 80)}) — kept prior snapshot`;

    return {
      ok: false,
      error: message,
      row: {
        ...site,
        date: snapshotDate,
        note,
      },
    };
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

export type BatchSiteOutcome = { id: number; ok: boolean };

/** Live Playwright + axe rescan for all batch sites; failed rows keep prior counts. */
export async function runBatchLiveRescan(options?: {
  baseRows?: WebsiteBatchResult[];
  onlyIds?: number[];
  /** Stop starting new sites after this timestamp so the request can report done. */
  deadline?: number;
  /**
   * One parallel group. Sites outside onlyIds stay untouched and are not
   * reported as finished, so the other groups can scan them.
   */
  chunk?: boolean;
  browserRef?: { current: Browser | null };
  onProgress?: (progress: BatchRefreshProgress, rows: WebsiteBatchResult[]) => void;
}): Promise<BatchSnapshot & { siteOutcomes?: BatchSiteOutcome[] }> {
  const generatedAt = new Date().toISOString();
  const snapshotDate = generatedAt.slice(0, 10);
  const prior = await getBatchSnapshot();
  const seeded =
    options?.baseRows && options.baseRows.length === prior.results.length
      ? options.baseRows
      : prior.results;
  const baseRows = seeded;
  const onlyIds = options?.onlyIds ? new Set(options.onlyIds) : null;
  const total = baseRows.length;

  const liveRows = baseRows.map((row) => ({ ...row }));
  const finishedIds: number[] = [];

  const publish = (
    progress: BatchRefreshProgress,
    rows: WebsiteBatchResult[],
  ) => {
    if (options?.onProgress) {
      options.onProgress(progress, rows);
      return;
    }
    setBatchRefreshProgress(progress, rows);
  };

  const report = (site: { id: number; name: string }, done: boolean) => {
    if (options?.chunk && onlyIds && !onlyIds.has(site.id)) return;
    if (done && !finishedIds.includes(site.id)) finishedIds.push(site.id);
    publish(
      {
        current: finishedIds.length,
        total,
        siteId: site.id,
        siteName: site.name,
        finishedIds: [...finishedIds],
      },
      liveRows.map((row) => ({ ...row })),
    );
  };

  if (process.env.VERCEL === "1" && !options?.browserRef) {
    setBatchRefreshProgress(
      { current: 0, total, siteName: "scan browser" },
      liveRows.map((row) => ({ ...row })),
    );
    try {
      await prepareScanBrowser(25_000);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const results = baseRows.map((site) => ({
        ...site,
        date: snapshotDate,
        note: site.note
          ? `${site.note}; rescan ${snapshotDate} failed (${message.slice(0, 80)}) — kept prior snapshot`
          : `Rescan ${snapshotDate} failed (${message.slice(0, 80)}) — kept prior snapshot`,
      }));
      return {
        generatedAt,
        date: snapshotDate,
        meta: {
          date: snapshotDate,
          rescannedOk: 0,
          rescannedFailed: baseRows.length,
          total: baseRows.length,
        },
        results,
        summary: computeBatchSummary(results),
      };
    }
  }
  const stopAt = options?.deadline ?? Number.POSITIVE_INFINITY;

  const outcomes = await mapWithConcurrency(
    baseRows,
    getBatchRescanConcurrency(),
    async (site, index) => {
      if (onlyIds && !onlyIds.has(site.id)) {
        const kept = new RegExp(
          `rescan ${snapshotDate}[\\s\\S]*kept prior snapshot`,
          "i",
        ).test(site.note ?? "");
        const skipped: RescanOutcome = {
          ok: !kept,
          error: kept ? "kept" : "",
          row: site,
        };
        liveRows[index] = site;
        report(site, true);
        return skipped;
      }
      if (options?.browserRef?.current && !options.browserRef.current.isConnected()) {
        options.browserRef.current = await replaceReservedScanBrowser(
          options.browserRef.current,
        );
      }
      report(site, false);
      if (Date.now() > stopAt) {
        const note = site.note
          ? `${site.note}; rescan ${snapshotDate} stopped at the host time limit — kept prior snapshot`
          : `Rescan ${snapshotDate} stopped at the host time limit — kept prior snapshot`;
        const outcome: RescanOutcome = {
          ok: false,
          error: "host time limit",
          retry: true,
          row: { ...site, date: snapshotDate, note },
        };
        liveRows[index] = outcome.row;
        report(site, true);
        return outcome;
      }
      const remaining = stopAt - Date.now();
      const scanBrowser = options?.browserRef?.current ?? undefined;
      if (options?.chunk && !scanBrowser) {
        const outcome: RescanOutcome = {
          ok: false,
          error: "scan browser closed",
          retry: true,
          row: {
            ...site,
            date: snapshotDate,
            note: site.note
              ? `${site.note}; rescan ${snapshotDate} failed — kept prior snapshot`
              : `Rescan ${snapshotDate} failed (scan browser closed) — kept prior snapshot`,
          },
        };
        liveRows[index] = outcome.row;
        report(site, true);
        return outcome;
      }
      const outcome = await rescanSite(
        site,
        snapshotDate,
        Math.max(3_000, Math.min(getBatchRescanSiteTimeoutMs(), remaining)),
        scanBrowser,
      );
      liveRows[index] = outcome.row;
      report(site, true);
      return outcome;
    },
  );

  const results = outcomes.map((o) => o.row);
  const counted =
    options?.chunk && onlyIds
      ? outcomes.filter((_, index) => onlyIds.has(baseRows[index].id))
      : outcomes;
  const rescannedOk = counted.filter((o) => o.ok).length;
  const rescannedFailed = counted.length - rescannedOk;

  const meta: BatchSnapshotMeta = {
    date: snapshotDate,
    rescannedOk,
    rescannedFailed,
    total: options?.chunk ? counted.length : baseRows.length,
  };

  return {
    generatedAt,
    date: snapshotDate,
    meta,
    results,
    summary: computeBatchSummary(results),
    siteOutcomes: options?.chunk
      ? counted.map((outcome) => ({
          id: outcome.row.id,
          ok: outcome.ok,
          retry: !outcome.ok && outcome.retry === true,
        }))
      : undefined,
  };
}
