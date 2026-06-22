import { useMemo } from "react";
import { useDqlQuery } from "./useDqlQuery";
import { ordersQuery, orderBizQuery, paymentBizQuery } from "../queries/orders";
import {
  parseOrders,
  mergeBizEvents,
  mergePayments,
  type RawOrderRow,
  type BizOrderRow,
  type PaymentRow,
  type OrderRecord,
} from "../utils/orders";

export interface UseOrdersResult {
  orders: OrderRecord[]; // log orders enriched with order + payment bizevent fields
  records: RawOrderRow[]; // raw gateway-log rows (for QueryState empty/loading)
  error: Error | null;
  isLoading: boolean;
}

// Runs the gateway-log order query plus the order.attempt and payment.attempt
// bizevent queries, then merges all three on order.id. Used by every tab.
export function useOrders(clause: string, refreshMs = 0): UseOrdersResult {
  const ordersQ = useDqlQuery<RawOrderRow>(ordersQuery(clause), refreshMs);
  const bizQ = useDqlQuery<BizOrderRow>(orderBizQuery(clause), refreshMs);
  const payQ = useDqlQuery<PaymentRow>(paymentBizQuery(clause), refreshMs);

  const orders = useMemo(
    () =>
      mergePayments(
        mergeBizEvents(parseOrders(ordersQ.records), bizQ.records),
        payQ.records,
      ),
    [ordersQ.records, bizQ.records, payQ.records],
  );

  return {
    orders,
    records: ordersQ.records,
    error: ordersQ.error ?? bizQ.error ?? payQ.error,
    isLoading: ordersQ.isLoading,
  };
}
