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
  resyncDate: "2026-11-30",
  flips: [
    {
      id: 2,
      name: "YouTube",
      from: "Fail",
      to: "Pass",
      why: "100 score, 0 issues — prior run reported critical ARIA noise.",
    },
    {
      id: 17,
      name: "eBay UK",
      from: "Fail",
      to: "Pass",
      why: "93 with 0 critical — serious count dropped on today’s page.",
    },
    {
      id: 22,
      name: "Lidl UK",
      from: "Fail",
      to: "Pass",
      why: "93 with 1 minor — crossed the ≥ 85 threshold.",
    },
    {
      id: 26,
      name: "example.com",
      from: "Pass",
      to: "Fail",
      why: "Score 37 with 9 issues — Pass needs ≥ 85 (no criticals).",
    },
  ] satisfies BatchPassFailFlip[],
};