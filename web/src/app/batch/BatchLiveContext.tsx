"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  rescanAccountsForEverySite,
  storedSnapshotReplacesServer,
  type BatchSnapshotMeta,
} from "@/lib/batch-snapshot-types";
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

type StoredSnapshot = {
  date: string;
  meta?: BatchSnapshotMeta;
  results: WebsiteBatchResult[];
};

const storedListeners = new Set<() => void>();

function subscribeStored(listener: () => void) {
  storedListeners.add(listener);
  return () => storedListeners.delete(listener);
}

function readStoredRaw(): string | null {
  try {
    return localStorage.getItem(STORED_SNAPSHOT_KEY);
  } catch {
    return null;
  }
}

function notifyStored() {
  for (const listener of storedListeners) listener();
}

function parseStored(raw: string | null): StoredSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSnapshot;
    if (!parsed.date || !Array.isArray(parsed.results)) return null;
    return parsed;
  } catch {
    return null;
  }
}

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
  const storedRaw = useSyncExternalStore(subscribeStored, readStoredRaw, () => null);
  const stored = useMemo(() => parseStored(storedRaw), [storedRaw]);
  const saved =
    stored &&
    storedSnapshotReplacesServer({
      storedDate: stored.date,
      storedMeta: stored.meta,
      storedCount: stored.results.length,
      serverDate: initialDate,
      serverMeta: initialMeta,
      serverCount: initialRows.length,
    })
      ? stored
      : null;

  useEffect(() => {
    if (!stored || saved) return;
    try {
      if (localStorage.getItem(STORED_SNAPSHOT_KEY) === storedRaw) {
        localStorage.removeItem(STORED_SNAPSHOT_KEY);
        notifyStored();
      }
    } catch {
      // Private mode can block storage. The page still shows the shared snapshot.
    }
  }, [saved, stored, storedRaw]);

  const [liveRows, setLiveRows] = useState<WebsiteBatchResult[] | null>(null);
  const [liveDate, setLiveDate] = useState<string | null>(null);
  const [liveMeta, setLiveMeta] = useState<BatchSnapshotMeta | null>(null);
  const [scanningId, setScanningId] = useState<number | null>(null);

  const rows = liveRows ?? saved?.results ?? initialRows;
  const date = liveDate ?? saved?.date ?? initialDate;
  const meta = liveMeta ?? saved?.meta ?? initialMeta;

  const setRows = useCallback((next: WebsiteBatchResult[]) => {
    setLiveRows(next);
  }, []);

  const setSnapshot = useCallback(
    (snapshot: {
      rows: WebsiteBatchResult[];
      date?: string;
      meta?: BatchSnapshotMeta;
    }) => {
      setLiveRows(snapshot.rows);
      if (snapshot.date) setLiveDate(snapshot.date);
      if (snapshot.meta) setLiveMeta(snapshot.meta);
      if (
        !snapshot.date ||
        !rescanAccountsForEverySite(snapshot.meta, snapshot.rows.length)
      ) {
        return;
      }
      try {
        const previous = parseStored(readStoredRaw());
        if (
          previous &&
          rescanAccountsForEverySite(previous.meta, previous.results.length) &&
          previous.date >= snapshot.date &&
          previous.meta.rescannedOk > snapshot.meta.rescannedOk
        ) {
          return;
        }
        localStorage.setItem(
          STORED_SNAPSHOT_KEY,
          JSON.stringify({
            date: snapshot.date,
            meta: snapshot.meta,
            results: snapshot.rows,
          }),
        );
        notifyStored();
      } catch {
        // Private mode or a full quota should not stop the scan.
      }
    },
    [],
  );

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
    [rows, date, meta, setRows, setSnapshot, scanningId, summary],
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
