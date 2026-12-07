"use client";

import { useBatchLive } from "./BatchLiveContext";

export function BatchLiveSummary() {
  const { summary } = useBatchLive();

  return (
    <>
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
            {summary.passedClean} clean · {summary.passedWithIssues} with issues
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
    </>
  );
}
