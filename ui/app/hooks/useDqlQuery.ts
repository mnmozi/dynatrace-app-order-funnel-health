import { useEffect } from "react";
import { useDql } from "@dynatrace-sdk/react-hooks";

export interface QueryCost {
  scannedBytes: number;
  scannedRecords: number;
}

export interface DqlQueryResult<T> {
  records: T[];
  types: unknown[];
  cost: QueryCost; // Grail scan cost from the query result metadata
  error: Error | null;
  isLoading: boolean;
  refetch: () => void;
}

// Thin wrapper over the idiomatic useDql hook: normalizes the result to the rows
// array, exposes the Grail scan cost (metadata.grail), and is the single seam for
// cross-cutting query behavior. Pass refreshMs > 0 to auto-poll.
export function useDqlQuery<T = Record<string, unknown>>(
  query: string,
  refreshMs = 0,
): DqlQueryResult<T> {
  const { data, error, isLoading, refetch } = useDql<T>(query);

  useEffect(() => {
    if (!refreshMs || refreshMs <= 0) return undefined;
    const id = setInterval(() => {
      void refetch();
    }, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs, refetch]);

  const grail = data?.metadata?.grail;

  return {
    records: (data?.records ?? []) as T[],
    types: (data?.types ?? []) as unknown[],
    cost: {
      scannedBytes: grail?.scannedBytes ?? 0,
      scannedRecords: grail?.scannedRecords ?? 0,
    },
    error: (error as Error | undefined) ?? null,
    isLoading,
    refetch: () => {
      void refetch();
    },
  };
}
