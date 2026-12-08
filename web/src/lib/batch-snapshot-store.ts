import fs from "node:fs/promises";
import path from "node:path";
import { get, list, put } from "@vercel/blob";
import { unstable_noStore as noStore } from "next/cache";
import { websiteBatchPass } from "./website-pass-fail";
import {
  BATCH_SNAPSHOT_DATE,
  BATCH_SNAPSHOT_META,
  WEBSITE_BATCH_RESULTS,
  type WebsiteBatchResult,
} from "./website-batch-results";
import type { BatchSnapshot, WebsiteBatchSummary } from "./batch-snapshot-types";
import { getDb } from "./db";
import publishedSnapshot from "./published-batch-snapshot.json";

export type {
  BatchSnapshot,
  BatchSnapshotMeta,
  WebsiteBatchSummary,
} from "./batch-snapshot-types";
export { batchResyncDetailFromMeta } from "./batch-snapshot-types";

const SHARED_SNAPSHOT_PATH = "lumen-batch-snapshot.json";
const SHARED_PART_PREFIX = "lumen-batch/runs";

export function sharedBatchStoreEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function safeScanId(value: string): string | null {
  return /^[a-zA-Z0-9-]{16,80}$/.test(value) ? value : null;
}

async function readSharedSnapshot(): Promise<BatchSnapshot | null> {
  if (!sharedBatchStoreEnabled()) return null;
  try {
    const result = await get(SHARED_SNAPSHOT_PATH, {
      access: "private",
      useCache: false,
    });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const parsed = JSON.parse(await new Response(result.stream).text()) as BatchSnapshot;
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeSharedSnapshot(snapshot: BatchSnapshot): Promise<void> {
  if (!sharedBatchStoreEnabled()) return;
  await put(SHARED_SNAPSHOT_PATH, JSON.stringify(snapshot), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

function snapshotPath(): string {
  if (process.env.VERCEL === "1") {
    return path.join("/tmp", "lumen-batch-snapshot.json");
  }
  return path.join(process.cwd(), "data", "batch-live-snapshot.json");
}

export function computeBatchSummary(
  results: WebsiteBatchResult[],
): WebsiteBatchSummary {
  return {
    tested: results.length,
    passed: results.filter((r) => websiteBatchPass(r.score, r.critical)).length,
    failed: results.filter((r) => !websiteBatchPass(r.score, r.critical))
      .length,
    passedClean: results.filter(
      (r) => websiteBatchPass(r.score, r.critical) && r.totalIssues === 0,
    ).length,
    passedWithIssues: results.filter(
      (r) => websiteBatchPass(r.score, r.critical) && r.totalIssues > 0,
    ).length,
    totalCritical: results.reduce((n, r) => n + r.critical, 0),
    totalSerious: results.reduce((n, r) => n + r.serious, 0),
    totalModerate: results.reduce((n, r) => n + r.moderate, 0),
    totalMinor: results.reduce((n, r) => n + r.minor, 0),
    totalIssues: results.reduce((n, r) => n + r.totalIssues, 0),
  };
}

function staticSnapshot(): BatchSnapshot {
  return {
    generatedAt: `${BATCH_SNAPSHOT_DATE}T00:00:00.000Z`,
    date: BATCH_SNAPSHOT_DATE,
    meta: { ...BATCH_SNAPSHOT_META },
    results: WEBSITE_BATCH_RESULTS,
    summary: computeBatchSummary(WEBSITE_BATCH_RESULTS),
  };
}

async function readLiveSnapshot(): Promise<BatchSnapshot | null> {
  try {
    const raw = await fs.readFile(snapshotPath(), "utf8");
    const parsed = JSON.parse(raw) as BatchSnapshot;
    if (
      !parsed?.results?.length ||
      !parsed.meta ||
      !parsed.summary ||
      !parsed.date
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isSnapshot(value: BatchSnapshot | null): value is BatchSnapshot {
  return Boolean(value?.results?.length && value.date && value.meta && value.summary);
}

function preferNewer(
  left: BatchSnapshot | null,
  right: BatchSnapshot | null,
): BatchSnapshot | null {
  if (!isSnapshot(left)) return isSnapshot(right) ? right : null;
  if (!isSnapshot(right)) return left;
  const leftAt = left.generatedAt ?? left.date;
  const rightAt = right.generatedAt ?? right.date;
  return leftAt >= rightAt ? left : right;
}

async function readStoredSnapshot(): Promise<BatchSnapshot | null> {
  try {
    const db = await getDb();
    const result = await db.query<{ payload: string }>(
      "SELECT payload FROM batch_snapshot WHERE id = $1",
      ["current"],
    );
    const raw = result.rows[0]?.payload;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BatchSnapshot;
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function publishedBatchSnapshot(): BatchSnapshot | null {
  const parsed = publishedSnapshot as BatchSnapshot;
  if (!parsed?.results?.length || !parsed.date || !parsed.meta || !parsed.summary) {
    return null;
  }
  return parsed;
}

async function readSavedSnapshot(): Promise<BatchSnapshot | null> {
  const [fileSnapshot, dbSnapshot, sharedSnapshot] = await Promise.all([
    readLiveSnapshot(),
    readStoredSnapshot(),
    readSharedSnapshot(),
  ]);
  return preferNewer(preferNewer(fileSnapshot, dbSnapshot), sharedSnapshot);
}

/** Prefer a saved scan, then the published snapshot, then the baked-in list. */
export async function getBatchSnapshot(): Promise<BatchSnapshot> {
  noStore();
  const saved = await readSavedSnapshot();
  return saved ?? publishedBatchSnapshot() ?? staticSnapshot();
}

export async function getBatchSnapshotSource(): Promise<"live" | "committed"> {
  noStore();
  const saved = await readSavedSnapshot();
  return saved ? "live" : "committed";
}

export async function saveBatchSnapshot(snapshot: BatchSnapshot): Promise<void> {
  const target = snapshotPath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, JSON.stringify(snapshot, null, 2), "utf8");
  try {
    const db = await getDb();
    await db.query(
      `INSERT INTO batch_snapshot (id, payload, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      ["current", JSON.stringify(snapshot)],
    );
  } catch (error) {
    console.error("Could not store batch snapshot in the database", error);
  }
  try {
    await writeSharedSnapshot(snapshot);
  } catch (error) {
    console.error("Could not store the shared batch snapshot", error);
  }
}

type ScanChunkOutcome = {
  id: number;
  ok: boolean;
  row: WebsiteBatchResult;
};

/** Save one live-scan group, then publish the full 28-site record once every site has an outcome. */
export async function publishScanChunk(input: {
  scanId: string;
  outcomes: ScanChunkOutcome[];
}): Promise<void> {
  if (!sharedBatchStoreEnabled()) return;
  const scanId = safeScanId(input.scanId);
  if (!scanId || input.outcomes.length === 0) return;

  const canonical = new Map(WEBSITE_BATCH_RESULTS.map((site) => [site.id, site]));
  const accepted = input.outcomes.flatMap((outcome) => {
    const site = canonical.get(outcome.row.id);
    if (!site) return [];
    return [
      {
        id: site.id,
        ok: outcome.ok,
        row: {
          ...outcome.row,
          id: site.id,
          name: site.name,
          url: site.url,
        },
      },
    ];
  });
  if (accepted.length === 0) return;

  await Promise.all(
    accepted.map((outcome) =>
      put(
        `${SHARED_PART_PREFIX}/${scanId}/${outcome.id}.json`,
        JSON.stringify({ ok: outcome.ok, row: outcome.row }),
        {
          access: "private",
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: "application/json",
          cacheControlMaxAge: 60,
        },
      ),
    ),
  );

  const loadParts = async () => {
    const listed = await list({
      prefix: `${SHARED_PART_PREFIX}/${scanId}/`,
      limit: 100,
    });
    const loadedParts = new Map<number, ScanChunkOutcome>();
    await Promise.all(
      listed.blobs.map(async (blob) => {
        const loaded = await get(blob.pathname, {
          access: "private",
          useCache: false,
        });
        if (!loaded || loaded.statusCode !== 200 || !loaded.stream) return;
        const parsed = JSON.parse(await new Response(loaded.stream).text()) as ScanChunkOutcome;
        const site = canonical.get(parsed?.row?.id);
        if (!site) return;
        loadedParts.set(site.id, {
          id: site.id,
          ok: parsed.ok,
          row: { ...parsed.row, id: site.id, name: site.name, url: site.url },
        });
      }),
    );
    return loadedParts;
  };

  let parts = await loadParts();
  if (parts.size !== WEBSITE_BATCH_RESULTS.length) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    parts = await loadParts();
  }
  if (parts.size !== WEBSITE_BATCH_RESULTS.length) return;
  const results = WEBSITE_BATCH_RESULTS.map((site) => parts.get(site.id)?.row);
  if (results.some((row) => !row)) return;

  const rescannedOk = WEBSITE_BATCH_RESULTS.filter(
    (site) => parts.get(site.id)?.ok,
  ).length;
  const date = new Date().toISOString().slice(0, 10);
  const completeResults = results as WebsiteBatchResult[];
  await writeSharedSnapshot({
    generatedAt: new Date().toISOString(),
    date,
    meta: {
      date,
      rescannedOk,
      rescannedFailed: WEBSITE_BATCH_RESULTS.length - rescannedOk,
      total: WEBSITE_BATCH_RESULTS.length,
    },
    results: completeResults,
    summary: computeBatchSummary(completeResults),
  });
}
