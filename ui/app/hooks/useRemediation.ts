import { useMemo } from "react";
import { useDqlQuery } from "./useDqlQuery";
import {
  failuresQueueQuery,
  declinesQueueQuery,
  remediationEventsQuery,
} from "../queries/orders";
import {
  parseQueue,
  stateByRef,
  mergeRemediation,
  type FailureRow,
  type DeclineRow,
  type RemediationEventRow,
  type QueueItem,
} from "../utils/remediation";

export interface UseRemediationResult {
  items: QueueItem[];
  error: Error | null;
  isLoading: boolean;
  refetch: () => void;
}

export function useRemediation(clause: string): UseRemediationResult {
  const failQ = useDqlQuery<FailureRow>(failuresQueueQuery(clause));
  const decQ = useDqlQuery<DeclineRow>(declinesQueueQuery(clause));
  const evQ = useDqlQuery<RemediationEventRow>(remediationEventsQuery(clause));

  const items = useMemo(
    () => mergeRemediation(parseQueue(failQ.records, decQ.records), stateByRef(evQ.records)),
    [failQ.records, decQ.records, evQ.records],
  );

  return {
    items,
    error: failQ.error ?? decQ.error ?? evQ.error,
    isLoading: failQ.isLoading || decQ.isLoading || evQ.isLoading,
    refetch: () => {
      failQ.refetch();
      decQ.refetch();
      evQ.refetch();
    },
  };
}
