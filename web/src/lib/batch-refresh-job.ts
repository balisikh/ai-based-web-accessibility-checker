import type { BatchSnapshotMeta, WebsiteBatchSummary } from "./batch-snapshot-types";
import type { WebsiteBatchResult } from "./website-batch-results";

export type BatchRefreshProgress = {
  current: number;
  total: number;
  siteId?: number;
  siteName?: string;
  /** Sites already handled in this run, so a cut-off request can resume the rest. */
  finishedIds?: number[];
};

export type BatchRefreshJobState =
  | {
      status: "idle";
    }
  | {
      status: "running";
      startedAt: string;
      progress: BatchRefreshProgress;
      results?: WebsiteBatchResult[];
    }
  | {
      status: "done";
      startedAt: string;
      finishedAt: string;
      date: string;
      meta: BatchSnapshotMeta;
      summary: WebsiteBatchSummary;
      results?: WebsiteBatchResult[];
      progress?: BatchRefreshProgress;
    }
  | {
      status: "failed";
      startedAt: string;
      finishedAt: string;
      error: string;
    };

const globalJob = globalThis as typeof globalThis & {
  __lumenBatchRefreshJob?: BatchRefreshJobState;
  __lumenBatchRefreshRun?: Promise<void>;
  __lumenBatchRefreshGeneration?: number;
};

/** A host-killed scan can leave status "running" on a warm instance. */
const STALE_RUN_MS = 290_000;

/** Drop a running mark that has no active work, or that has used up the host time limit. */
export function reclaimStaleBatchRefresh(): void {
  const job = globalJob.__lumenBatchRefreshJob;
  if (!job || job.status !== "running") return;
  const started = Date.parse(job.startedAt);
  const ageMs = Number.isFinite(started) ? Date.now() - started : Number.POSITIVE_INFINITY;
  if (globalJob.__lumenBatchRefreshRun && ageMs <= STALE_RUN_MS) return;
  globalJob.__lumenBatchRefreshGeneration =
    (globalJob.__lumenBatchRefreshGeneration ?? 0) + 1;
  globalJob.__lumenBatchRefreshRun = undefined;
  globalJob.__lumenBatchRefreshJob = { status: "idle" };
}

export function getBatchRefreshJob(): BatchRefreshJobState {
  return globalJob.__lumenBatchRefreshJob ?? { status: "idle" };
}

export function isBatchRefreshRunning(): boolean {
  reclaimStaleBatchRefresh();
  return globalJob.__lumenBatchRefreshJob?.status === "running";
}

export function setBatchRefreshProgress(
  progress: BatchRefreshProgress,
  results?: WebsiteBatchResult[],
): void {
  const job = globalJob.__lumenBatchRefreshJob;
  if (job?.status === "running") {
    job.progress = progress;
    if (results) job.results = results;
  }
}

export async function runBatchRefreshJob(work: () => Promise<{
  date: string;
  meta: BatchSnapshotMeta;
  summary: WebsiteBatchSummary;
  results?: WebsiteBatchResult[];
}>): Promise<void> {
  if (globalJob.__lumenBatchRefreshRun) {
    return globalJob.__lumenBatchRefreshRun;
  }

  const startedAt = new Date().toISOString();
  const generation = (globalJob.__lumenBatchRefreshGeneration ?? 0) + 1;
  globalJob.__lumenBatchRefreshGeneration = generation;
  globalJob.__lumenBatchRefreshJob = {
    status: "running",
    startedAt,
    progress: { current: 0, total: 28 },
  };

  const stillCurrent = () => globalJob.__lumenBatchRefreshGeneration === generation;

  globalJob.__lumenBatchRefreshRun = (async () => {
    try {
      const result = await work();
      if (!stillCurrent()) return;
      const previous = globalJob.__lumenBatchRefreshJob;
      globalJob.__lumenBatchRefreshJob = {
        status: "done",
        startedAt,
        finishedAt: new Date().toISOString(),
        date: result.date,
        meta: result.meta,
        summary: result.summary,
        results: result.results,
        progress: previous?.status === "running" ? previous.progress : undefined,
      };
    } catch (error) {
      if (!stillCurrent()) return;
      globalJob.__lumenBatchRefreshJob = {
        status: "failed",
        startedAt,
        finishedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      if (stillCurrent()) globalJob.__lumenBatchRefreshRun = undefined;
    }
  })();

  return globalJob.__lumenBatchRefreshRun;
}

/** Report the rows scanned so far so the page gets a finished result before the host cuts the request. */
export function completeRunningBatchRefresh(result: {
  date: string;
  meta: BatchSnapshotMeta;
  summary: WebsiteBatchSummary;
  results?: WebsiteBatchResult[];
}): void {
  const job = globalJob.__lumenBatchRefreshJob;
  if (job?.status !== "running") return;
  globalJob.__lumenBatchRefreshGeneration =
    (globalJob.__lumenBatchRefreshGeneration ?? 0) + 1;
  globalJob.__lumenBatchRefreshRun = undefined;
  globalJob.__lumenBatchRefreshJob = {
    status: "done",
    startedAt: job.startedAt,
    finishedAt: new Date().toISOString(),
    date: result.date,
    meta: result.meta,
    summary: result.summary,
    results: result.results ?? (job.results ? [...job.results] : undefined),
    progress: job.progress,
  };
}

export function clearBatchRefreshJobIfDone(): void {
  const job = globalJob.__lumenBatchRefreshJob;
  if (job?.status === "done" || job?.status === "failed") {
    globalJob.__lumenBatchRefreshJob = { status: "idle" };
  }
}
