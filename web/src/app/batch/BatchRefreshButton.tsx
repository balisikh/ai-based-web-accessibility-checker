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
  const { setSnapshot, setScanningId } = useBatchLive();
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
      let finished = false;
      let latestRows: WebsiteBatchResult[] | undefined;
      const seenFinished = new Set<number>();
      const applyStreamJob = (job: NonNullable<BatchRefreshJobResponse["job"]>) => {
        for (const id of job.progress?.finishedIds ?? []) seenFinished.add(id);
        if (job.results?.length) {
          latestRows = job.results;
          const meta = snapshotMeta(job.date, job.meta);
          setSnapshot({ rows: job.results, date: job.date, meta });
          rememberSnapshot(job.results, job.date, meta);
        }
        if (job.progress?.siteId) setScanningId(job.progress.siteId);
        if (job.status === "running") {
          setMessage(
            `${formatProgress(job.progress)} Staying on this page — all 28 sites update here.`,
          );
          return;
        }
        setScanningId(null);
        if (job.status === "failed") {
          finished = true;
          setMessage(job.error ?? "Batch refresh failed.");
          setState("error");
          return;
        }
        const totalSites = job.results?.length ?? job.progress?.total ?? 28;
        if (seenFinished.size >= totalSites) {
          finished = true;
          setMessage(doneMessage(job));
          setState("done");
        }
      };

      const readJobStream = async (res: Response) => {
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const consume = (line: string) => {
          if (!line.trim()) return;
          const parsed = JSON.parse(line) as BatchRefreshJobResponse;
          if (parsed.job) applyStreamJob(parsed.job);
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

      try {
        let busyWaits = 0;
        for (let attempt = 0; attempt < 4 && !finished; attempt += 1) {
          const onlyIds = latestRows
            ?.map((row) => row.id)
            .filter((id) => !seenFinished.has(id));
          if (attempt > 0 && (!onlyIds || onlyIds.length === 0)) {
            finished = true;
            setScanningId(null);
            setMessage(
              "Rescan finished. Scores on this page are the latest results.",
            );
            setState("done");
            break;
          }
          if (attempt > 0 && onlyIds) {
            setMessage(
              `Continuing the remaining ${onlyIds.length} sites on this page…`,
            );
          }
          const res = await fetch("/api/batch/refresh/stream", {
            method: "POST",
            headers:
              attempt > 0
                ? { "Content-Type": "application/json" }
                : undefined,
            body:
              attempt > 0 && latestRows && onlyIds
                ? JSON.stringify({ results: latestRows, onlyIds })
                : undefined,
          });
          if (res.status === 409) {
            const body = (await res.json().catch(() => ({}))) as BatchRefreshJobResponse;
            if (body.job) applyStreamJob(body.job);
            if (finished) return;
            if (body.job?.status === "running" && busyWaits < 6) {
              busyWaits += 1;
              attempt -= 1;
              setMessage(
                "A scan is still finishing on the server. This page will continue it.",
              );
              await new Promise((resolve) => setTimeout(resolve, 5_000));
              continue;
            }
            setMessage(
              "A scan is still finishing. Wait a minute, then press Run a live scan again.",
            );
            setState("error");
            setScanningId(null);
            return;
          }
          if (!res.ok || !res.body) {
            const body = (await res.json().catch(() => ({}))) as { error?: string };
            if (attempt === 0 || !latestRows) {
              setMessage(body.error ?? "Could not start the live rescan.");
              setState("error");
              return;
            }
            continue;
          }
          await readJobStream(res);
        }
        if (!finished) {
          setScanningId(null);
          setMessage(
            seenFinished.size > 0
              ? `Rescan finished. ${seenFinished.size} of 28 sites were checked. Scores on this page are the latest results.`
              : "Rescan finished. Scores on this page are the latest results.",
          );
          setState("done");
        }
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
  }, [enabled, mode, pollJob, setSnapshot, setScanningId, stopPolling]);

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
