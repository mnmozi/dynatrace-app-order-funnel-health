import { useMemo } from "react";
import { useDqlQuery } from "./useDqlQuery";
import { ordersQuery, orderBizQuery } from "../queries/orders";
import {
  parseOrders,
  mergeBizEvents,
  type RawOrderRow,
  type BizOrderRow,
  type OrderRecord,
} from "../utils/orders";

export interface UseOrdersResult {
  orders: OrderRecord[]; // log orders enriched with bizevent business fields
  records: RawOrderRow[]; // raw gateway-log rows (for QueryState empty/loading)
  error: Error | null;
  isLoading: boolean;
}

// Runs the gateway-log order query and the bizevent business-field query, then
// merges them on trace_id. Used by every tab so enrichment is consistent.
export function useOrders(clause: string, refreshMs = 0): UseOrdersResult {
  const ordersQ = useDqlQuery<RawOrderRow>(ordersQuery(clause), refreshMs);
  const bizQ = useDqlQuery<BizOrderRow>(orderBizQuery(clause), refreshMs);

  const orders = useMemo(
    () => mergeBizEvents(parseOrders(ordersQ.records), bizQ.records),
    [ordersQ.records, bizQ.records],
  );

  return {
    orders,
    records: ordersQ.records,
    error: ordersQ.error ?? bizQ.error,
    isLoading: ordersQ.isLoading,
  };
}
