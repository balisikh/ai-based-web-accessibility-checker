import { JsonLd } from "@/components/JsonLd";
import { pageMetadata } from "@/lib/seo";
import {
  isBatchRefreshEnabled,
  isVercelBatchStreamEnabled,
} from "@/lib/batch-refresh-config";
import {
  batchResyncDetailFromMeta,
  getBatchSnapshot,
} from "@/lib/batch-snapshot-store";
import {
  BATCH_NOTES_COLUMN_HINT,
  BATCH_SNAPSHOT_NOTE,
  PASS_FAIL_RULE_LINE,
} from "@/lib/product-copy";
import { BatchLiveProvider } from "./BatchLiveContext";
import { BatchLiveSummary } from "./BatchLiveSummary";
import { BatchRefreshButton } from "./BatchRefreshButton";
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
    <BatchLiveProvider initialRows={results}>
    <main className="scan-shell">
      <JsonLd page="batch" />
      <section className="batch-panel" aria-labelledby="batch-heading">
        <div className="batch-page-head">
          <div>
            <p className="batch-page-eyebrow">Portfolio test set</p>
            <h1 id="batch-heading">Website batch results</h1>
            <p className="lede batch-lede">
              {BATCH_SNAPSHOT_NOTE} Last full live resync{" "}
              <strong>{date}</strong> ({batchResyncDetailFromMeta(meta)}).
              <strong>Run a live scan</strong> rescans all 28 sites on
              this page. It does not open the single-URL checker.
            </p>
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
