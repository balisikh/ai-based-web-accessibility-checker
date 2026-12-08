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
  const total = job.meta?.total;
  if (
    total !== undefined &&
    updated !== undefined &&
    updated + failed === total
  ) {
    if (failed === 0) {
      return job.date
        ? `All ${total} sites rescanned (${job.date}). Scores on this page are the new results.`
        : `All ${total} sites rescanned. Scores on this page are the new results.`;
    }
    return job.date
      ? `All ${total} sites rescanned (${job.date}). ${updated} updated on this page. ${failed} kept their previous scores.`
      : `All ${total} sites rescanned. ${updated} updated on this page. ${failed} kept their previous scores.`;
  }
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

function meterFromStatus(
  message: string | null,
  status: RefreshState,
): { current: number; total: number } | null {
  if (!message) return null;
  if (status === "done") {
    const all = message.match(/All (\d+) sites rescanned/);
    if (!all) return null;
    const total = Number(all[1]);
    return { current: total, total };
  }
  if (status !== "loading") return null;
  const finished = message.match(/(\d+) of (\d+) finished/);
  if (finished) {
    return { current: Number(finished[1]), total: Number(finished[2]) };
  }
  const rescanning = message.match(/Rescanning (\d+) of (\d+)/);
  if (rescanning) {
    return { current: Number(rescanning[1]), total: Number(rescanning[2]) };
  }
  return null;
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
      const reported = new Set<number>();
      const finalOk = new Map<number, boolean>();
      let activeName: string | undefined;
      const total = merged.length || 28;

      const showProgress = () => {
        setMessage(parallelMessage(reported.size, total, activeName));
      };

      const applyChunk = (group: number[], job: StreamJob, settleRetries: boolean) => {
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
        for (const id of finished) reported.add(id);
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
          if (!outcome.ok && outcome.retry && !settleRetries) {
            finalOk.delete(outcome.id);
            reported.delete(outcome.id);
            continue;
          }
          finalOk.set(outcome.id, outcome.ok);
          reported.add(outcome.id);
        }
        if (changed) {
          setSnapshot({ rows: merged.map((row) => ({ ...row })) });
        }
        showProgress();
      };

      const readChunkStream = async (
        res: Response,
        group: number[],
        settleRetries: boolean,
      ) => {
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const consume = (line: string) => {
          if (!line.trim()) return;
          const parsed = JSON.parse(line) as { job?: StreamJob };
          if (parsed.job) applyChunk(group, parsed.job, settleRetries);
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

      const runGroup = async (group: number[], settleRetries: boolean) => {
        const pending = group.filter((id) => !finalOk.has(id));
        if (pending.length === 0) return;
        for (let busy = 0; busy < 45; busy += 1) {
          try {
            const res = await fetch("/api/batch/refresh/stream", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                parallel: true,
                onlyIds: pending,
                results: merged.map((row) => ({ ...row })),
              }),
            });
            if (res.status === 409) {
              const body = (await res.json().catch(() => ({}))) as { busy?: boolean };
              if (body.busy) {
                await sleep(2_000);
                continue;
              }
            }
            if (!res.ok || !res.body) {
              await sleep(2_000);
              continue;
            }
            await readChunkStream(res, pending, settleRetries);
            return;
          } catch {
            await sleep(2_000);
          }
        }
      };

      try {
        const ids = initialRows.map((row) => row.id);
        await Promise.all(groupIds(ids).map((group) => runGroup(group, false)));
        for (let pass = 0; pass < 2; pass += 1) {
          const missing = ids.filter((id) => !finalOk.has(id));
          if (missing.length === 0) break;
          activeName = undefined;
            setMessage(
            `${total - missing.length} of ${total} finished. Checking the remaining ${missing.length}… Staying on this page — all 28 sites update here.`,
          );
          await runGroup(missing, pass === 1);
        }
        setScanningId(null);
        if (finalOk.size === 0) {
          setMessage("The live rescan could not start. Press Run a live scan again.");
          setState("error");
          return;
        }
        if (finalOk.size !== ids.length) {
          setMessage(
            `Checking the remaining ${ids.length - finalOk.size} of ${total} sites did not finish. Press Run a live scan again.`,
          );
          setState("error");
          return;
        }
        const date = new Date().toISOString().slice(0, 10);
        const rescannedOk = ids.filter((id) => finalOk.get(id) === true).length;
        const rescannedFailed = ids.filter((id) => finalOk.get(id) === false).length;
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
  const meter = meterFromStatus(message, state);
  const meterPct =
    meter && meter.total > 0 ? Math.round((meter.current / meter.total) * 100) : 0;

  return (
    <div className="batch-refresh-wrap">
      <button
        type="button"
        className="batch-refresh-btn batch-head-cta"
        onClick={onRefresh}
        disabled={busy}
        aria-busy={busy}
        title={
          enabled
            ? "Update all 28 sites in the background. Filters, the table, and other links stay usable."
            : "A full live rescan runs on localhost, where Playwright is available."
        }
      >
        {busy
          ? meter
            ? `${meter.current} of ${meter.total}`
            : "Scanning…"
          : label}
      </button>
      {meter ? (
        <div
          className={`batch-scan-meter${state === "done" ? " batch-scan-meter-done" : ""}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={meter.total}
          aria-valuenow={meter.current}
          aria-label={`${meter.current} of ${meter.total} sites finished`}
        >
          <div className="batch-scan-meter-top">
            <span>
              {state === "done"
                ? `${meter.total} of ${meter.total} complete`
                : `${meter.current} of ${meter.total}`}
            </span>
            <span>{meterPct}%</span>
          </div>
          <div className="batch-scan-meter-track">
            <div className="batch-scan-meter-fill" style={{ width: `${meterPct}%` }} />
          </div>
        </div>
      ) : null}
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
