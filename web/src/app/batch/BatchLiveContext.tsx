"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { WebsiteBatchResult } from "@/lib/website-batch-results";
import { websiteBatchPass } from "@/lib/website-pass-fail";

type BatchLiveContextValue = {
  rows: WebsiteBatchResult[];
  setRows: (rows: WebsiteBatchResult[]) => void;
  scanningId: number | null;
  setScanningId: (id: number | null) => void;
  summary: {
    tested: number;
    passed: number;
    failed: number;
    passedClean: number;
    passedWithIssues: number;
    totalIssues: number;
    totalCritical: number;
    totalSerious: number;
    totalModerate: number;
    totalMinor: number;
  };
};

const BatchLiveContext = createContext<BatchLiveContextValue | null>(null);

export function BatchLiveProvider({
  initialRows,
  children,
}: {
  initialRows: WebsiteBatchResult[];
  children: ReactNode;
}) {
  const [rows, setRows] = useState(initialRows);
  const [scanningId, setScanningId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("lumen-batch-live-rows");
      if (!raw) return;
      const parsed = JSON.parse(raw) as WebsiteBatchResult[];
      if (Array.isArray(parsed) && parsed.length === initialRows.length) {
        setRows(parsed);
      }
    } catch {
      // Ignore a stale or unreadable browser copy.
    }
  }, [initialRows.length]);

  const summary = useMemo(() => {
    const passedRows = rows.filter((row) =>
      websiteBatchPass(row.score, row.critical),
    );
    return {
      tested: rows.length,
      passed: passedRows.length,
      failed: rows.length - passedRows.length,
      passedClean: passedRows.filter((row) => row.totalIssues === 0).length,
      passedWithIssues: passedRows.filter((row) => row.totalIssues > 0).length,
      totalIssues: rows.reduce((n, row) => n + row.totalIssues, 0),
      totalCritical: rows.reduce((n, row) => n + row.critical, 0),
      totalSerious: rows.reduce((n, row) => n + row.serious, 0),
      totalModerate: rows.reduce((n, row) => n + row.moderate, 0),
      totalMinor: rows.reduce((n, row) => n + row.minor, 0),
    };
  }, [rows]);

  const value = useMemo(
    () => ({ rows, setRows, scanningId, setScanningId, summary }),
    [rows, scanningId, summary],
  );

  return (
    <BatchLiveContext.Provider value={value}>{children}</BatchLiveContext.Provider>
  );
}

export function useBatchLive(): BatchLiveContextValue {
  const value = useContext(BatchLiveContext);
  if (!value) {
    throw new Error("useBatchLive must be used inside BatchLiveProvider");
  }
  return value;
}
