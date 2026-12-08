import { isVercelBatchStreamEnabled } from "@/lib/batch-refresh-config";
import {
  completeRunningBatchRefresh,
  getBatchRefreshJob,
  isBatchRefreshRunning,
  runBatchRefreshJob,
} from "@/lib/batch-refresh-job";
import { runBatchLiveRescan } from "@/lib/batch-live-rescan";
import {
  computeBatchSummary,
  saveBatchSnapshot,
} from "@/lib/batch-snapshot-store";
import type { WebsiteBatchResult } from "@/lib/website-batch-results";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * One-request rescan for Vercel. Progress stays on this connection because
 * serverless instances do not share the in-memory background job.
 */
export async function POST(request: Request) {
  let onlyIds: number[] | undefined;
  let baseRows: WebsiteBatchResult[] | undefined;
  const raw = await request.text();
  if (raw.trim()) {
    try {
      const body = JSON.parse(raw) as {
        onlyIds?: unknown;
        results?: unknown;
      };
      if (Array.isArray(body.onlyIds)) {
        onlyIds = body.onlyIds.filter(
          (id): id is number => typeof id === "number" && Number.isInteger(id),
        );
      }
      if (Array.isArray(body.results)) {
        baseRows = body.results as WebsiteBatchResult[];
      }
    } catch {
      return new Response(JSON.stringify({ error: "Invalid rescan payload." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  if (!isVercelBatchStreamEnabled()) {
    return new Response(
      JSON.stringify({
        error: "Streaming batch rescan is only used on the Vercel host.",
      }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  }

  if (isBatchRefreshRunning()) {
    return new Response(
      JSON.stringify({
        error: "A batch refresh is already in progress.",
        job: getBatchRefreshJob(),
      }),
      { status: 409, headers: { "Content-Type": "application/json" } },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      send({
        job: {
          status: "running",
          progress: { current: 0, total: 28, siteName: "scan browser" },
        },
      });
      const pump = setInterval(() => {
        const job = getBatchRefreshJob();
        if (job.status === "running") send({ job });
      }, 1500);

      try {
        const deadline = Date.now() + 170_000;
        const work = runBatchRefreshJob(async () => {
          const snapshot = await runBatchLiveRescan({
            baseRows,
            onlyIds,
            deadline,
          });
          try {
            await saveBatchSnapshot(snapshot);
          } catch (error) {
            console.error("Could not persist batch snapshot", error);
          }
          return {
            date: snapshot.date,
            meta: snapshot.meta,
            summary: snapshot.summary,
            results: snapshot.results,
          };
        });
        await Promise.race([
          work,
          new Promise((resolve) => setTimeout(resolve, 185_000)),
        ]);
        if (getBatchRefreshJob().status === "running") {
          const running = getBatchRefreshJob();
          const results =
            running.status === "running" ? running.results : undefined;
          const finished = running.status === "running"
            ? (running.progress.finishedIds?.length ?? running.progress.current)
            : 0;
          const total =
            results?.length ??
            (running.status === "running" ? running.progress.total : 28);
          const date = new Date().toISOString().slice(0, 10);
          completeRunningBatchRefresh({
            date,
            meta: {
              date,
              rescannedOk: finished,
              rescannedFailed: Math.max(0, total - finished),
              total,
            },
            summary: results
              ? computeBatchSummary(results)
              : {
                  tested: total,
                  passed: 0,
                  failed: total,
                  passedClean: 0,
                  passedWithIssues: 0,
                  totalCritical: 0,
                  totalSerious: 0,
                  totalModerate: 0,
                  totalMinor: 0,
                  totalIssues: 0,
                },
            results,
          });
        }
        send({ job: getBatchRefreshJob() });
      } catch (error) {
        send({
          job: {
            status: "failed",
            error: error instanceof Error ? error.message : "Batch rescan failed.",
          },
        });
      } finally {
        clearInterval(pump);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
