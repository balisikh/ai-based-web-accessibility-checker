"use client";

import { batchResyncDetailFromMeta } from "@/lib/batch-snapshot-types";
import { useBatchLive } from "./BatchLiveContext";

export function BatchSnapshotLede({ note }: { note: string }) {
  const { date, meta } = useBatchLive();

  return (
    <p className="lede batch-lede">
      {note} Last full live resync <strong>{date}</strong> (
      {batchResyncDetailFromMeta(meta)}).{" "}
      <strong>Run a live scan</strong> rescans all 28 sites on this page. It
      does not open the single-URL checker.
    </p>
  );
}
