import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { pageMetadata } from "@/lib/seo";
import { isBatchRefreshEnabled } from "@/lib/batch-refresh-config";
import {
  batchResyncDetailFromMeta,
  getBatchSnapshot,
} from "@/lib/batch-snapshot-store";
import {
  BATCH_NOTES_COLUMN_HINT,
  BATCH_SNAPSHOT_NOTE,
  PASS_FAIL_RULE_LINE,
} from "@/lib/product-copy";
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
  const { results, summary, date, meta } = snapshot;
  const refreshEnabled = isBatchRefreshEnabled();

  return (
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
              Live checks use the{" "}
              <Link href="/">accessibility checker</Link>.
            </p>
          </div>
          <div className="batch-head-actions">
            <BatchRefreshButton enabled={refreshEnabled} />
            <Link href="/" className="batch-single-link">
              Check one URL
            </Link>
          </div>
        </div>

        <BatchReadGuide />

        <h2 className="batch-section-title">Overview</h2>
        <ul className="batch-summary" aria-label="Batch totals">
          <li>
            <span className="batch-summary-label">Tested</span>
            <strong>{summary.tested}</strong>
          </li>
          <li className="batch-summary-pass">
            <span className="batch-summary-label">Passed</span>
            <strong>{summary.passed}</strong>
            <span className="batch-summary-sub">
              {summary.passedClean} clean · {summary.passedWithIssues} with
              issues
            </span>
          </li>
          <li className="batch-summary-fail">
            <span className="batch-summary-label">Failed</span>
            <strong>{summary.failed}</strong>
          </li>
          <li>
            <span className="batch-summary-label">Total issues</span>
            <strong>{summary.totalIssues}</strong>
          </li>
        </ul>

        <h2 className="batch-section-title">Severity totals (all 28 sites)</h2>
        <ul
          className="batch-summary batch-summary-severity"
          aria-label="Severity totals across all 28 sites"
        >
          <li className="batch-summary-sev batch-summary-sev-critical">
            <span className="sev sev-critical">Critical</span>
            <strong>{summary.totalCritical}</strong>
          </li>
          <li className="batch-summary-sev batch-summary-sev-serious">
            <span className="sev sev-serious">Serious</span>
            <strong>{summary.totalSerious}</strong>
          </li>
          <li className="batch-summary-sev batch-summary-sev-moderate">
            <span className="sev sev-moderate">Moderate</span>
            <strong>{summary.totalModerate}</strong>
          </li>
          <li className="batch-summary-sev batch-summary-sev-minor">
            <span className="sev sev-minor">Minor</span>
            <strong>{summary.totalMinor}</strong>
          </li>
        </ul>

        <p className="hint batch-rule">
          {PASS_FAIL_RULE_LINE} {BATCH_NOTES_COLUMN_HINT} Source:{" "}
          <code>TEST_RESULTS.md</code> in the repo.
        </p>

        <BatchResyncStrip />
        <BatchResultsSection rows={results} />
      </section>
    </main>
  );
}
