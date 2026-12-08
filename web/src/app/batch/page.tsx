import { JsonLd } from "@/components/JsonLd";
import { pageMetadata } from "@/lib/seo";
import {
  isBatchRefreshEnabled,
  isVercelBatchStreamEnabled,
} from "@/lib/batch-refresh-config";
import { getBatchSnapshot } from "@/lib/batch-snapshot-store";
import {
  BATCH_NOTES_COLUMN_HINT,
  BATCH_SNAPSHOT_NOTE,
  PASS_FAIL_RULE_LINE,
} from "@/lib/product-copy";
import { BatchLiveProvider } from "./BatchLiveContext";
import { BatchLiveSummary } from "./BatchLiveSummary";
import { BatchRefreshButton } from "./BatchRefreshButton";
import { BatchSnapshotLede } from "./BatchSnapshotLede";
import { BatchReadGuide } from "./BatchReadGuide";
import { BatchResultsSection } from "./BatchResultsSection";
import { BatchResyncStrip } from "./BatchResyncStrip";

export const metadata = pageMetadata({
  title: "28-site batch accessibility results",
  description:
    "Pass and fail counts for 28 public websites — static axe snapshot with scores, severity totals, and recommended actions per site.",
  path: "/batch",
});

export const dynamic = "force-dynamic";

export default async function BatchResultsPage() {
  const snapshot = await getBatchSnapshot();
  const { results, date, meta } = snapshot;
  const refreshEnabled = isBatchRefreshEnabled();
  const vercelStream = isVercelBatchStreamEnabled();

  return (
    <BatchLiveProvider
      initialRows={results}
      initialDate={date}
      initialMeta={meta}
    >
    <main className="scan-shell">
      <JsonLd
        page="batch"
        resyncDate={date}
        tested={snapshot.summary.tested}
      />
      <section className="batch-panel" aria-labelledby="batch-heading">
        <div className="batch-page-head">
          <div>
            <p className="batch-page-eyebrow">Portfolio test set</p>
            <h1 id="batch-heading">Website batch results</h1>
            <BatchSnapshotLede note={BATCH_SNAPSHOT_NOTE} />
          </div>
          <div className="batch-head-actions">
            <BatchRefreshButton
              enabled={refreshEnabled || vercelStream}
              mode={vercelStream ? "stream" : "background"}
            />
          </div>
        </div>

        <BatchReadGuide />

        <BatchLiveSummary />

        <p className="hint batch-rule">
          {PASS_FAIL_RULE_LINE} {BATCH_NOTES_COLUMN_HINT} Source:{" "}
          <code>TEST_RESULTS.md</code> in the repo.
        </p>

        <BatchResyncStrip />
        <BatchResultsSection rows={results} />
      </section>
    </main>
    </BatchLiveProvider>
  );
}
