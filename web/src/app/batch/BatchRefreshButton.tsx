"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BatchSnapshotMeta } from "@/lib/batch-snapshot-types";
import type { WebsiteBatchResult } from "@/lib/website-batch-results";
import { useBatchLive } from "./BatchLiveContext";

type RefreshState = "idle" | "loading" | "done" | "error";

type BatchRefreshJobResponse = {
  job?: {
    status: "idle" | "running" | "done" | "failed";
    progress?: {
      current: number;
      total: number;
      siteId?: number;
      siteName?: string;
      finishedIds?: number[];
    };
    results?: WebsiteBatchResult[];
    date?: string;
    meta?: Partial<BatchSnapshotMeta>;
    error?: string;
  };
};

type BatchRefreshButtonProps = {
  /** When false, a full Playwright rescan is not available on this host. */
  enabled?: boolean;
  /** Vercel keeps the scan on one request. Localhost uses a background job. */
  mode?: "background" | "stream";
  label?: string;
};

function formatProgress(progress?: {
  current: number;
  total: number;
  siteName?: string;
}): string {
  if (!progress) {
    return "Rescanning all 28 sites in the background…";
  }
  if (progress.siteName === "scan browser") {
    return `Opening the scan browser (0 of ${progress.total} finished)…`;
  }
  if (progress.siteName) {
    return `Scanning ${progress.siteName} (${progress.current} of ${progress.total} finished)…`;
  }
  return `Rescanning ${progress.current} of ${progress.total}…`;
}

function doneMessage(job: NonNullable<BatchRefreshJobResponse["job"]>): string {
  const failed = job.meta?.rescannedFailed ?? 0;
  const updated = job.meta?.rescannedOk;
  if (failed > 0 && updated !== undefined) {
    return `Rescan finished. ${updated} sites updated on this page. ${failed} kept their previous scores.`;
  }
  return job.date
    ? `All 28 sites rescanned (${job.date}). Scores on this page are the new results.`
    : "All 28 sites rescanned. Scores on this page are the new results.";
}

const STORED_SNAPSHOT_KEY = "lumen-batch-live-snapshot";
const PARALLEL_GROUPS = 4;

type SiteOutcome = { id: number; ok: boolean; retry?: boolean };

type StreamJob = NonNullable<BatchRefreshJobResponse["job"]> & {
  siteOutcomes?: SiteOutcome[];
};

function groupIds(ids: number[]): number[][] {
  const size = Math.max(1, Math.ceil(ids.length / PARALLEL_GROUPS));
  const groups: number[][] = [];
  for (let index = 0; index < ids.length; index += size) {
    groups.push(ids.slice(index, index + size));
  }
  return groups;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parallelMessage(finished: number, total: number, siteName?: string): string {
  if (siteName) {
    return `Scanning ${siteName} (${finished} of ${total} finished)… Staying on this page — all 28 sites update here.`;
  }
  if (finished === 0) {
    return `Opening the scan browser (0 of ${total} finished)… Staying on this page — all 28 sites update here.`;
  }
  return `Rescanning ${finished} of ${total}… Staying on this page — all 28 sites update here.`;
}

function snapshotMeta(
  date: string | undefined,
  meta: Partial<BatchSnapshotMeta> | undefined,
): BatchSnapshotMeta | undefined {
  if (
    !date ||
    meta?.rescannedOk === undefined ||
    meta.rescannedFailed === undefined ||
    meta.total === undefined
  ) {
    return undefined;
  }
  return {
    date,
    rescannedOk: meta.rescannedOk,
    rescannedFailed: meta.rescannedFailed,
    total: meta.total,
  };
}

function rememberSnapshot(
  rows: WebsiteBatchResult[],
  date?: string,
  meta?: BatchSnapshotMeta,
) {
  try {
    const previous = localStorage.getItem(STORED_SNAPSHOT_KEY);
    const parsed = previous
      ? (JSON.parse(previous) as { date?: string; meta?: BatchSnapshotMeta })
      : {};
    localStorage.setItem(
      STORED_SNAPSHOT_KEY,
      JSON.stringify({
        date: date ?? parsed.date,
        meta: meta ?? parsed.meta,
        results: rows,
      }),
    );
  } catch {
    // Private mode or a full quota should not stop the scan.
  }
}

export function BatchRefreshButton({
  enabled = true,
  mode = "background",
  label = "Run a live scan",
}: BatchRefreshButtonProps) {
  const { rows, setSnapshot, setScanningId } = useBatchLive();
  const [state, setState] = useState<RefreshState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPolling(), [stopPolling]);

  const pollJob = useCallback(async () => {
    const res = await fetch("/api/batch/refresh", { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as BatchRefreshJobResponse;
    const job = body.job;

    if (!job || job.status === "idle") {
      return;
    }

    if (job.results?.length) {
      const meta = snapshotMeta(job.date, job.meta);
      setSnapshot({ rows: job.results, date: job.date, meta });
      rememberSnapshot(job.results, job.date, meta);
    }
    if (job.progress?.siteId) {
      setScanningId(job.progress.siteId);
    }

    if (job.status === "running") {
      setMessage(
        `${formatProgress(job.progress)} Staying on this page — all 28 sites update here.`,
      );
      return;
    }

    stopPolling();
    setScanningId(null);

    if (job.status === "done") {
      setMessage(doneMessage(job));
      setState("done");
      return;
    }

    setMessage(job.error ?? "Batch refresh failed.");
    setState("error");
  }, [setSnapshot, setScanningId, stopPolling]);

  const onRefresh = useCallback(async () => {
    if (!enabled) {
      setMessage(
        "Rescanning all 28 sites is not available on this host.",
      );
      setState("error");
      return;
    }

    stopPolling();
    setState("loading");
    setMessage(
      mode === "stream"
        ? "Rescanning all 28 sites on this page. You can keep using the table."
        : "Updating all 28 sites in the background. You can keep using this page.",
    );

    if (mode === "stream") {
      const initialRows = rows.map((row) => ({ ...row }));
      const merged = initialRows.map((row) => ({ ...row }));
      const outcomes = new Map<number, boolean>();
      let activeName: string | undefined;
      const total = merged.length || 28;
      const checkedCount = () => outcomes.size;

      const showProgress = () => {
        setMessage(parallelMessage(checkedCount(), total, activeName));
      };

      const applyChunk = (group: number[], job: StreamJob) => {
        const owned = new Set(group);
        if (job.progress?.siteName && job.progress.siteName !== "scan browser") {
          activeName = job.progress.siteName;
        }
        if (job.progress?.siteId && owned.has(job.progress.siteId)) {
          setScanningId(job.progress.siteId);
        }
        const finished = new Set(
          (job.progress?.finishedIds ?? []).filter((id) => owned.has(id)),
        );
        for (const id of finished) {
          if (!outcomes.has(id)) outcomes.set(id, true);
        }
        let changed = false;
        if (job.results?.length) {
          for (const row of job.results) {
            if (!finished.has(row.id)) continue;
            const index = merged.findIndex((item) => item.id === row.id);
            if (index >= 0) {
              merged[index] = row;
              changed = true;
            }
          }
        }
        for (const outcome of job.siteOutcomes ?? []) {
          if (!owned.has(outcome.id)) continue;
          if (!outcome.ok && outcome.retry) outcomes.delete(outcome.id);
          else outcomes.set(outcome.id, outcome.ok);
        }
        if (changed) {
          setSnapshot({ rows: merged.map((row) => ({ ...row })) });
        }
        showProgress();
      };

      const readChunkStream = async (res: Response, group: number[]) => {
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const consume = (line: string) => {
          if (!line.trim()) return;
          const parsed = JSON.parse(line) as { job?: StreamJob };
          if (parsed.job) applyChunk(group, parsed.job);
        };
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) consume(line);
        }
        if (buffer.trim()) consume(buffer);
      };

      const runGroup = async (group: number[]) => {
        let pending = group.filter((id) => !outcomes.has(id));
        for (let wave = 0; wave < 3 && pending.length > 0; wave += 1) {
          const requested = [...pending];
          let started = false;
          for (let busy = 0; busy < 24 && !started; busy += 1) {
            try {
              const res = await fetch("/api/batch/refresh/stream", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  parallel: true,
                  onlyIds: requested,
                  results: merged.map((row) => ({ ...row })),
                }),
              });
              if (res.status === 409) {
                const body = (await res.json().catch(() => ({}))) as { busy?: boolean };
                if (body.busy) {
                  await sleep(5_000);
                  continue;
                }
                break;
              }
              if (!res.ok || !res.body) {
                await sleep(3_000);
                continue;
              }
              started = true;
              await readChunkStream(res, requested);
            } catch {
              await sleep(3_000);
            }
          }
          pending = requested.filter((id) => !outcomes.has(id));
        }
      };

      try {
        const ids = initialRows.map((row) => row.id);
        await Promise.all(groupIds(ids).map((group) => runGroup(group)));
        let leftovers = ids.filter((id) => !outcomes.has(id));
        for (let pass = 0; pass < 3 && leftovers.length > 0; pass += 1) {
          activeName = undefined;
          setMessage(
            `Checking the remaining ${leftovers.length} sites on this page…`,
          );
          await runGroup(leftovers);
          leftovers = ids.filter((id) => !outcomes.has(id));
        }
        setScanningId(null);
        if (outcomes.size === 0) {
          setMessage("The live rescan could not start. Press Run a live scan again.");
          setState("error");
          return;
        }
        const date = new Date().toISOString().slice(0, 10);
        const rescannedFailed = merged.filter((row) => outcomes.get(row.id) !== true).length;
        const rescannedOk = merged.length - rescannedFailed;
        const meta = snapshotMeta(date, {
          date,
          rescannedOk,
          rescannedFailed,
          total: merged.length,
        });
        const nextRows = merged.map((row) => ({ ...row }));
        setSnapshot({ rows: nextRows, date, meta });
        rememberSnapshot(nextRows, date, meta);
        setMessage(
          doneMessage({
            status: "done",
            date,
            meta,
          }),
        );
        setState("done");
      } catch {
        setMessage("The live rescan connection dropped before all 28 sites finished.");
        setState("error");
        setScanningId(null);
      }
      return;
    }

    try {
      const res = await fetch("/api/batch/refresh", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        retryAfterSec?: number;
        job?: BatchRefreshJobResponse["job"];
      };

      if (res.status === 409 && body.job?.status === "running") {
        setMessage(formatProgress(body.job.progress));
        pollRef.current = setInterval(() => {
          void pollJob();
        }, 2000);
        return;
      }

      if (!res.ok && res.status !== 202) {
        const detail =
          body.error ??
          (res.status === 429
            ? "Refresh rate limit reached."
            : "Refresh failed.");
        const retry =
          body.retryAfterSec !== undefined
            ? ` Try again in ${Math.ceil(body.retryAfterSec / 60)} min.`
            : "";
        setMessage(`${detail}${retry}`);
        setState("error");
        return;
      }

      setMessage(formatProgress(body.job?.progress));
      pollRef.current = setInterval(() => {
        void pollJob();
      }, 2000);
      void pollJob();
    } catch {
      setMessage("Network error — could not reach the refresh API.");
      setState("error");
    }
  }, [enabled, mode, pollJob, rows, setSnapshot, setScanningId, stopPolling]);

  const busy = state === "loading";

  return (
    <div className="batch-refresh-wrap">
      <button
        type="button"
        className="batch-refresh-btn batch-head-cta"
        onClick={onRefresh}
        disabled={busy}
        aria-busy={busy}
        aria-live="polite"
        title={
          enabled
            ? "Update all 28 sites in the background. Filters, the table, and other links stay usable."
            : "A full live rescan runs on localhost, where Playwright is available."
        }
      >
        {busy ? "Updating snapshot…" : label}
      </button>
      {message ? (
        <p
          className={`batch-refresh-status batch-refresh-status-${state}`}
          role="status"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
