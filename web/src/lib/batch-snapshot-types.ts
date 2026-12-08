import type { WebsiteBatchResult } from "./website-batch-results";

/** Shared batch snapshot types — safe for client and server (no Node.js imports). */

export type BatchSnapshotMeta = {
  date: string;
  rescannedOk: number;
  rescannedFailed: number;
  total: number;
};

export type WebsiteBatchSummary = {
  tested: number;
  passed: number;
  failed: number;
  passedClean: number;
  passedWithIssues: number;
  totalCritical: number;
  totalSerious: number;
  totalModerate: number;
  totalMinor: number;
  totalIssues: number;
};

export type BatchSnapshot = {
  generatedAt: string;
  date: string;
  meta: BatchSnapshotMeta;
  results: WebsiteBatchResult[];
  summary: WebsiteBatchSummary;
};

export function batchResyncDetailFromMeta(meta: BatchSnapshotMeta): string {
  const { rescannedOk, total, rescannedFailed } = meta;
  if (rescannedFailed === 0) {
    return `all ${total} sites scanned live`;
  }
  return `${rescannedOk}/${total} sites scanned live · ${rescannedFailed} kept prior snapshot`;
}

/** A run is complete only when every site has a success or a kept-prior outcome. */
export function rescanAccountsForEverySite(
  meta: BatchSnapshotMeta | undefined,
  resultCount: number,
): meta is BatchSnapshotMeta {
  return Boolean(
    meta &&
      resultCount > 0 &&
      meta.total === resultCount &&
      meta.rescannedOk + meta.rescannedFailed === meta.total,
  );
}

/**
 * A browser-saved scan may replace the shared snapshot only when it finished
 * every site and scanned at least as many sites successfully. The same date
 * keeps the shared snapshot on a tie, so a thinner rerun cannot hide it.
 */
export function storedSnapshotReplacesServer(input: {
  storedDate: string;
  storedMeta: BatchSnapshotMeta | undefined;
  storedCount: number;
  serverDate: string;
  serverMeta: BatchSnapshotMeta;
  serverCount: number;
}): boolean {
  if (!rescanAccountsForEverySite(input.storedMeta, input.storedCount)) return false;
  if (input.storedCount !== input.serverCount) return false;
  if (input.storedDate < input.serverDate) return false;
  const serverOk = rescanAccountsForEverySite(input.serverMeta, input.serverCount)
    ? input.serverMeta.rescannedOk
    : 0;
  if (input.storedDate === input.serverDate) {
    return input.storedMeta.rescannedOk > serverOk;
  }
  return input.storedMeta.rescannedOk >= serverOk;
}
