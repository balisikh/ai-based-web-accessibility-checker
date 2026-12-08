/**
 * Editorial callout for the latest full batch resync — update after each batch:sync.
 */
export type BatchPassFailFlip = {
  id: number;
  name: string;
  from: "Pass" | "Fail";
  to: "Pass" | "Fail";
  why: string;
};

export const BATCH_RESYNC_HIGHLIGHTS = {
  resyncDate: "2026-12-08",
  note: "Scores refreshed for 27 of 28 sites. Pass/Fail stays 10 pass and 18 fail. 1 site kept its previous score.",
  flips: [] as BatchPassFailFlip[],
};