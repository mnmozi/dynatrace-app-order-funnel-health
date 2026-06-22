import { useMemo } from "react";
import { useDqlQuery } from "./useDqlQuery";
import {
  ordersQuery,
  orderBizQuery,
  paymentBizQuery,
  investigatedQuery,
} from "../queries/orders";
import {
  parseOrders,
  mergeBizEvents,
  mergePayments,
  markInvestigated,
  investigatedIdSet,
  type RawOrderRow,
  type BizOrderRow,
  type PaymentRow,
  type InvestigatedRow,
  type OrderRecord,
} from "../utils/orders";

export interface UseOrdersResult {
  orders: OrderRecord[]; // log orders enriched with order + payment bizevent fields
  records: RawOrderRow[]; // raw gateway-log rows (for QueryState empty/loading)
  error: Error | null;
  isLoading: boolean;
  refetchInvestigated: () => void; // re-read the investigated set after a write
}

// Runs the gateway-log order query plus the order.attempt and payment.attempt
// bizevent queries, then merges all three on order.id. Also reads back the
// orderxray.order.investigated events the app itself wrote, to flag those rows.
export function useOrders(clause: string, refreshMs = 0): UseOrdersResult {
  const ordersQ = useDqlQuery<RawOrderRow>(ordersQuery(clause), refreshMs);
  const bizQ = useDqlQuery<BizOrderRow>(orderBizQuery(clause), refreshMs);
  const payQ = useDqlQuery<PaymentRow>(paymentBizQuery(clause), refreshMs);
  const invQ = useDqlQuery<InvestigatedRow>(investigatedQuery(clause), refreshMs);

  const orders = useMemo(
    () =>
      markInvestigated(
        mergePayments(
          mergeBizEvents(parseOrders(ordersQ.records), bizQ.records),
          payQ.records,
        ),
        investigatedIdSet(invQ.records),
      ),
    [ordersQ.records, bizQ.records, payQ.records, invQ.records],
  );

  return {
    orders,
    records: ordersQ.records,
    error: ordersQ.error ?? bizQ.error ?? payQ.error,
    isLoading: ordersQ.isLoading,
    refetchInvestigated: invQ.refetch,
  };
}
