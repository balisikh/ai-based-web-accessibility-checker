import fs from "node:fs/promises";
import path from "node:path";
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
  return preferNewer(await readLiveSnapshot(), await readStoredSnapshot());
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
}
