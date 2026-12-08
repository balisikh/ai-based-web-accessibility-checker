"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { BatchSnapshotMeta } from "@/lib/batch-snapshot-types";
import type { WebsiteBatchResult } from "@/lib/website-batch-results";
import { websiteBatchPass } from "@/lib/website-pass-fail";

type BatchLiveContextValue = {
  rows: WebsiteBatchResult[];
  date: string;
  meta: BatchSnapshotMeta;
  setRows: (rows: WebsiteBatchResult[]) => void;
  setSnapshot: (snapshot: {
    rows: WebsiteBatchResult[];
    date?: string;
    meta?: BatchSnapshotMeta;
  }) => void;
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

const STORED_SNAPSHOT_KEY = "lumen-batch-live-snapshot";

export function BatchLiveProvider({
  initialRows,
  initialDate,
  initialMeta,
  children,
}: {
  initialRows: WebsiteBatchResult[];
  initialDate: string;
  initialMeta: BatchSnapshotMeta;
  children: ReactNode;
}) {
  const [rows, setRows] = useState(initialRows);
  const [date, setDate] = useState(initialDate);
  const [meta, setMeta] = useState(initialMeta);
  const [scanningId, setScanningId] = useState<number | null>(null);

  const setSnapshot = useCallback(
    (snapshot: {
      rows: WebsiteBatchResult[];
      date?: string;
      meta?: BatchSnapshotMeta;
    }) => {
      setRows(snapshot.rows);
      if (snapshot.date) setDate(snapshot.date);
      if (snapshot.meta) setMeta(snapshot.meta);
    },
    [],
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORED_SNAPSHOT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        date?: string;
        meta?: BatchSnapshotMeta;
        results?: WebsiteBatchResult[];
      };
      if (
        !parsed.date ||
        !Array.isArray(parsed.results) ||
        parsed.results.length !== initialRows.length ||
        parsed.date < initialDate
      ) {
        return;
      }
      setRows(parsed.results);
      setDate(parsed.date);
      if (parsed.meta) setMeta(parsed.meta);
    } catch {
      // Ignore a stale or unreadable browser copy.
    }
  }, [initialDate, initialRows.length]);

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
    () => ({
      rows,
      date,
      meta,
      setRows,
      setSnapshot,
      scanningId,
      setScanningId,
      summary,
    }),
    [rows, date, meta, setSnapshot, scanningId, summary],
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
