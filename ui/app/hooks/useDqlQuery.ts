import { useEffect } from "react";
import { useDql } from "@dynatrace-sdk/react-hooks";

export interface DqlQueryResult<T> {
  records: T[];
  // Column type descriptors from the query result; needed by Strato chart
  // converters (e.g. convertToTimeseries). Empty until data arrives.
  types: unknown[];
  error: Error | null;
  isLoading: boolean;
  refetch: () => void;
}

// Thin wrapper over the idiomatic useDql hook: normalizes the result to the
// rows array (data.records) that pages and <QueryState> consume, and is the
// single seam for cross-cutting query behavior. Pass refreshMs > 0 to auto-poll.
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

  return {
    records: (data?.records ?? []) as T[],
    types: (data?.types ?? []) as unknown[],
    error: (error as Error | undefined) ?? null,
    isLoading,
    refetch: () => {
      void refetch();
    },
  };
}
