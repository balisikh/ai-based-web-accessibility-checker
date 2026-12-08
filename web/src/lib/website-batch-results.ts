/**
 * Snapshot of batch runs — synced from the 2026-12-08 live rescan.
 * Static data only: no impact on live scan performance.
 */
export type WebsiteBatchResult = {
  id: number;
  name: string;
  url: string;
  score: number;
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
  totalIssues: number;
  date: string;
  note?: string;
};

export const BATCH_SNAPSHOT_DATE = "2026-12-08";

/** Last full live rescan stats. */
export const BATCH_SNAPSHOT_META = {
  date: "2026-12-08",
  rescannedOk: 27,
  rescannedFailed: 1,
  total: 28,
};

/** Human-readable resync coverage for batch page and home sidebar. */
export function batchResyncDetail(): string {
  const { rescannedOk, total, rescannedFailed } = BATCH_SNAPSHOT_META;
  if (rescannedFailed === 0) {
    return `all ${total} sites scanned live`;
  }
  return `${rescannedOk}/${total} sites scanned live · ${rescannedFailed} kept prior snapshot`;
}

export const WEBSITE_BATCH_RESULTS: WebsiteBatchResult[] = [
  { id: 1, name: "Google UK", url: "https://www.google.co.uk/", score: 100, critical: 0, serious: 0, moderate: 0, minor: 0, totalIssues: 0, date: "2026-12-08" },
  { id: 2, name: "YouTube", url: "https://www.youtube.com/", score: 100, critical: 0, serious: 0, moderate: 0, minor: 0, totalIssues: 0, date: "2026-12-08" },
  { id: 3, name: "BBC Weather Southall", url: "https://www.bbc.co.uk/weather/2637490", score: 0, critical: 1, serious: 14, moderate: 3, minor: 0, totalIssues: 18, date: "2026-12-08" },
  { id: 4, name: "BBC iPlayer", url: "https://www.bbc.co.uk/iplayer", score: 86, critical: 0, serious: 0, moderate: 2, minor: 0, totalIssues: 2, date: "2026-12-08" },
  { id: 5, name: "BBC News", url: "https://www.bbc.co.uk/news", score: 100, critical: 0, serious: 0, moderate: 0, minor: 0, totalIssues: 0, date: "2026-12-08" },
  { id: 6, name: "Disney+ UK", url: "https://www.disneyplus.com/en-gb", score: 91, critical: 0, serious: 0, moderate: 0, minor: 3, totalIssues: 3, date: "2026-12-08" },
  { id: 7, name: "GitHub balisikh", url: "https://github.com/balisikh", score: 100, critical: 0, serious: 0, moderate: 0, minor: 0, totalIssues: 0, date: "2026-12-08", note: "Profile page" },
  { id: 8, name: "ChatGPT", url: "https://chatgpt.com", score: 65, critical: 1, serious: 0, moderate: 1, minor: 1, totalIssues: 3, date: "2026-12-08" },
  { id: 9, name: "Spotify Web Player", url: "https://open.spotify.com/", score: 0, critical: 80, serious: 0, moderate: 2, minor: 18, totalIssues: 100, date: "2026-12-08", note: "Re-scan: app shell / login — confirm in UI" },
  { id: 10, name: "Google Maps", url: "https://www.google.com/maps", score: 100, critical: 0, serious: 0, moderate: 0, minor: 0, totalIssues: 0, date: "2026-12-08" },
  { id: 11, name: "Google Mail (Gmail)", url: "https://mail.google.com", score: 33, critical: 1, serious: 0, moderate: 6, minor: 0, totalIssues: 7, date: "2026-12-08", note: "Sign-in surface" },
  { id: 12, name: "Google Docs", url: "https://docs.google.com", score: 33, critical: 1, serious: 0, moderate: 6, minor: 0, totalIssues: 7, date: "2026-12-08" },
  { id: 13, name: "Google Sheets", url: "https://sheets.google.com", score: 33, critical: 1, serious: 0, moderate: 6, minor: 0, totalIssues: 7, date: "2026-12-08" },
  { id: 14, name: "Google Slides", url: "https://slides.google.com", score: 33, critical: 1, serious: 0, moderate: 6, minor: 0, totalIssues: 7, date: "2026-12-08" },
  { id: 15, name: "Yahoo", url: "https://www.yahoo.com", score: 68, critical: 0, serious: 1, moderate: 2, minor: 1, totalIssues: 4, date: "2026-12-08" },
  { id: 16, name: "Amazon UK", url: "https://www.amazon.co.uk", score: 65, critical: 0, serious: 0, moderate: 5, minor: 0, totalIssues: 5, date: "2026-12-08", note: "Re-scan when page loads cleanly (avoid bot shell); rescan 2026-07-30 failed — kept prior snapshot; rescan 2026-12-07 failed — kept prior snapshot; rescan 2026-12-08 failed — kept prior snapshot; rescan 2026-12-08 failed — kept prior snapshot" },
  { id: 17, name: "eBay UK", url: "https://www.ebay.co.uk", score: 93, critical: 0, serious: 0, moderate: 1, minor: 0, totalIssues: 1, date: "2026-12-08" },
  { id: 18, name: "Netflix UK", url: "https://www.netflix.com/gb/", score: 0, critical: 0, serious: 0, moderate: 17, minor: 0, totalIssues: 17, date: "2026-12-08" },
  { id: 19, name: "ITVX", url: "https://www.itv.com/watch", score: 79, critical: 0, serious: 0, moderate: 3, minor: 0, totalIssues: 3, date: "2026-12-08" },
  { id: 20, name: "Channel 4", url: "https://www.channel4.com/", score: 68, critical: 0, serious: 1, moderate: 2, minor: 1, totalIssues: 4, date: "2026-12-08" },
  { id: 21, name: "Channel 5", url: "https://www.channel5.com/", score: 79, critical: 0, serious: 0, moderate: 3, minor: 0, totalIssues: 3, date: "2026-12-08" },
  { id: 22, name: "Lidl UK", url: "https://www.lidl.co.uk/", score: 93, critical: 0, serious: 0, moderate: 1, minor: 0, totalIssues: 1, date: "2026-12-08" },
  { id: 23, name: "Tesco", url: "https://www.tesco.com/", score: 57, critical: 0, serious: 1, moderate: 4, minor: 0, totalIssues: 5, date: "2026-12-08" },
  { id: 24, name: "Iceland", url: "https://www.iceland.co.uk/", score: 57, critical: 0, serious: 1, moderate: 4, minor: 0, totalIssues: 5, date: "2026-12-08" },
  { id: 25, name: "Wikipedia (en Main Page)", url: "https://en.wikipedia.org/wiki/Main_Page", score: 91, critical: 0, serious: 0, moderate: 0, minor: 3, totalIssues: 3, date: "2026-12-08" },
  { id: 26, name: "example.com", url: "https://example.com/", score: 37, critical: 0, serious: 0, moderate: 9, minor: 0, totalIssues: 9, date: "2026-12-08" },
  { id: 27, name: "W3C bad demo", url: "https://www.w3.org/WAI/demos/bad/before/home.html", score: 0, critical: 34, serious: 10, moderate: 23, minor: 0, totalIssues: 67, date: "2026-12-08" },
  { id: 28, name: "W3Schools", url: "https://www.w3schools.com/", score: 0, critical: 1, serious: 6, moderate: 93, minor: 0, totalIssues: 100, date: "2026-12-08" },
];

import { websiteBatchPass } from "./website-pass-fail";

export const WEBSITE_BATCH_SUMMARY = {
  tested: WEBSITE_BATCH_RESULTS.length,
  passed: WEBSITE_BATCH_RESULTS.filter((r) => websiteBatchPass(r.score, r.critical))
    .length,
  failed: WEBSITE_BATCH_RESULTS.filter(
    (r) => !websiteBatchPass(r.score, r.critical),
  ).length,
  passedClean: WEBSITE_BATCH_RESULTS.filter(
    (r) => websiteBatchPass(r.score, r.critical) && r.totalIssues === 0,
  ).length,
  passedWithIssues: WEBSITE_BATCH_RESULTS.filter(
    (r) => websiteBatchPass(r.score, r.critical) && r.totalIssues > 0,
  ).length,
  totalCritical: WEBSITE_BATCH_RESULTS.reduce((n, r) => n + r.critical, 0),
  totalSerious: WEBSITE_BATCH_RESULTS.reduce((n, r) => n + r.serious, 0),
  totalModerate: WEBSITE_BATCH_RESULTS.reduce((n, r) => n + r.moderate, 0),
  totalMinor: WEBSITE_BATCH_RESULTS.reduce((n, r) => n + r.minor, 0),
  totalIssues: WEBSITE_BATCH_RESULTS.reduce((n, r) => n + r.totalIssues, 0),
};
