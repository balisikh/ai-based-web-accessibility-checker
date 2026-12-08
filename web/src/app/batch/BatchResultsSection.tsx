"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { WebsiteBatchResult } from "@/lib/website-batch-results";
import { batchGuidanceForRow } from "@/lib/website-batch-guidance";
import { websiteBatchPass } from "@/lib/website-pass-fail";
import {
  BATCH_FILTER_TAG_KEYS,
  BATCH_TAG_LABELS,
  type BatchFilterTagKey,
  tagsForBatchSite,
} from "@/lib/website-batch-tags";
import { BatchGuidanceCell } from "./BatchGuidanceCell";
import { useBatchLive } from "./BatchLiveContext";
import { BatchMobileCards } from "./BatchMobileCards";
import { BatchResultCallouts } from "./BatchResultCallouts";

type BatchSeverity = "critical" | "serious" | "moderate" | "minor";

function BatchSeverityCount({
  severity,
  count,
}: {
  severity: BatchSeverity;
  count: number;
}) {
  if (count === 0) {
    return <span className="batch-sev-zero">0</span>;
  }
  return (
    <span className={`batch-sev-num sev sev-${severity}`}>{count}</span>
  );
}

function rowMatchesFilters(
  row: WebsiteBatchResult,
  active: Set<BatchFilterTagKey>,
): boolean {
  if (active.size === 0) return true;
  const tags = tagsForBatchSite(row);
  return [...active].some((key) => tags.includes(key));
}

export function BatchResultsSection({ rows }: { rows: WebsiteBatchResult[] }) {
  const live = useBatchLive();
  const displayRows = live.rows.length ? live.rows : rows;
  const [activeFilters, setActiveFilters] = useState<Set<BatchFilterTagKey>>(
    () => new Set(),
  );

  const filteredRows = useMemo(
    () => displayRows.filter((row) => rowMatchesFilters(row, activeFilters)),
    [displayRows, activeFilters],
  );

  const toggleFilter = (key: BatchFilterTagKey) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const clearFilters = () => setActiveFilters(new Set());

  const filtering = activeFilters.size > 0;

  return (
    <>
      <div className="batch-filter-bar">
        <p className="batch-filter-label" id="batch-filter-label">
          Filter by tag
        </p>
        <div
          className="batch-filter-chips"
          role="group"
          aria-labelledby="batch-filter-label"
        >
          {BATCH_FILTER_TAG_KEYS.map((key) => {
            const pressed = activeFilters.has(key);
            return (
              <button
                key={key}
                type="button"
                className={`batch-filter-chip${pressed ? " batch-filter-chip-active" : ""}`}
                aria-pressed={pressed}
                onClick={() => toggleFilter(key)}
              >
                {BATCH_TAG_LABELS[key] ?? key}
              </button>
            );
          })}
          {filtering ? (
            <button
              type="button"
              className="batch-filter-clear"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          ) : null}
        </div>
        <p className="batch-filter-status" aria-live="polite">
          {filtering
            ? `Showing ${filteredRows.length} of ${displayRows.length} websites`
            : `All ${displayRows.length} websites`}
        </p>
      </div>

      {filteredRows.length === 0 ? (
        <p className="batch-filter-empty" role="status">
          No sites match these tags.{" "}
          <button type="button" className="batch-filter-clear-link" onClick={clearFilters}>
            Clear filters
          </button>
        </p>
      ) : (
        <BatchMobileCards rows={filteredRows} scanningId={live.scanningId} />
      )}

      <h2 className="batch-section-title batch-section-title-table">
        All websites
      </h2>

      {filteredRows.length === 0 ? null : (
        <div className="batch-table-wrap batch-table-desktop">
          <table className="batch-table">
            <caption className="sr-only">
              All batch websites with score, severity counts, and pass or fail
            </caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Website</th>
                <th scope="col">Score</th>
                <th scope="col">Critical</th>
                <th scope="col">Serious</th>
                <th scope="col">Moderate</th>
                <th scope="col">Minor</th>
                <th scope="col">Total</th>
                <th scope="col">Result</th>
                <th scope="col">Notes &amp; recommendations</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const pass = websiteBatchPass(row.score, row.critical);
                const guidanceView = batchGuidanceForRow(row);
                return (
                  <tr
                    key={row.id}
                    className={`batch-row batch-row-${pass ? "pass" : "fail"}${
                      live.scanningId === row.id ? " batch-row-scanning" : ""
                    }`}
                  >
                    <td>{row.id}</td>
                    <td>
                      <a
                        href={row.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {row.name}
                      </a>
                      <ul className="batch-tag-row" aria-label="Site tags">
                        {tagsForBatchSite(row).map((tag) => (
                          <li key={tag}>
                            <span className="batch-tag">
                              {BATCH_TAG_LABELS[tag] ?? tag}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td>{row.score}</td>
                    <td className="batch-sev-cell">
                      <BatchSeverityCount
                        severity="critical"
                        count={row.critical}
                      />
                    </td>
                    <td className="batch-sev-cell">
                      <BatchSeverityCount
                        severity="serious"
                        count={row.serious}
                      />
                    </td>
                    <td className="batch-sev-cell">
                      <BatchSeverityCount
                        severity="moderate"
                        count={row.moderate}
                      />
                    </td>
                    <td className="batch-sev-cell">
                      <BatchSeverityCount
                        severity="minor"
                        count={row.minor}
                      />
                    </td>
                    <td>{row.totalIssues}</td>
                    <td>
                      <span
                        className={`batch-badge batch-badge-${pass ? "pass" : "fail"}`}
                      >
                        {pass ? "Pass" : "Fail"}
                      </span>
                      <BatchResultCallouts row={row} />
                    </td>
                    <td className="batch-notes">
                      <BatchGuidanceCell guidance={guidanceView} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="batch-footer">
        <Link href="/">← Back to checker</Link>
      </p>
    </>
  );
}