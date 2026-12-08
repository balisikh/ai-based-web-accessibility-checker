import type { RateLimitOptions } from "./rate-limit";

/** Whether POST /api/batch/refresh and the batch page Refresh button are active. */
export function isBatchRefreshEnabled(): boolean {
  if (process.env.BATCH_REFRESH_ENABLED === "0") return false;
  if (process.env.BATCH_REFRESH_ENABLED === "1") return true;
  // Vercel uses the streaming route. Leave the background job off.
  if (process.env.VERCEL === "1") return false;
  // Local `next dev` and `next start` both have Chrome/Playwright.
  return true;
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Rate limit for starting a batch refresh (self-hosted can override via env). */
export function getBatchRefreshRateLimit(): RateLimitOptions {
  const enabledLocally = isBatchRefreshEnabled();
  const devLike =
    process.env.NODE_ENV === "development" ||
    (enabledLocally && process.env.CI !== "true");

  const defaultMax = devLike ? 5 : 1;
  const defaultWindowMs = devLike ? 10 * 60_000 : 3_600_000;

  return {
    limit: envInt("BATCH_REFRESH_RATE_LIMIT_MAX", defaultMax),
    windowMs: envInt("BATCH_REFRESH_RATE_LIMIT_WINDOW_MS", defaultWindowMs),
  };
}

/**
 * Parallel live rescans. Local Chrome can take four pages.
 * The Vercel browser runs in one process, so two pages keeps the count moving.
 */
export function getBatchRescanConcurrency(): number {
  const fallback = process.env.VERCEL === "1" ? 2 : 4;
  return Math.min(6, Math.max(1, envInt("BATCH_RESCAN_CONCURRENCY", fallback)));
}

/** Fail a single batch site after this many ms so one slow URL cannot stall the run. */
export function getBatchRescanSiteTimeoutMs(): number {
  const fallback = process.env.VERCEL === "1" ? 12_000 : 20_000;
  return envInt("BATCH_RESCAN_SITE_TIMEOUT_MS", fallback);
}

/** Vercel runs the 28-site rescan inside one request instead of a background job. */
export function isVercelBatchStreamEnabled(): boolean {
  return process.env.VERCEL === "1" && process.env.BATCH_REFRESH_ENABLED !== "0";
}
