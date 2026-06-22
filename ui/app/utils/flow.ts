import type { OrderRecord } from "./orders";

// Aggregated flow counts: attempt → outcome → (payment, for created orders).
export interface OrderFlowCounts {
  attempted: number;
  created: number;
  failed4xx: number;
  failed5xx: number;
  pending: number;
  approved: number; // among created
  declined: number; // among created
  paymentOther: number; // created but no payment status
}

export function orderFlow(orders: OrderRecord[]): OrderFlowCounts {
  let created = 0;
  let failed4xx = 0;
  let failed5xx = 0;
  let pending = 0;
  let approved = 0;
  let declined = 0;
  for (const o of orders) {
    switch (o.outcome) {
      case "created":
        created += 1;
        if (o.payment === "approved") approved += 1;
        else if (o.payment === "declined") declined += 1;
        break;
      case "client_error":
        failed4xx += 1;
        break;
      case "server_error":
        failed5xx += 1;
        break;
      default:
        pending += 1;
        break;
    }
  }
  return {
    attempted: orders.length,
    created,
    failed4xx,
    failed5xx,
    pending,
    approved,
    declined,
    paymentOther: created - approved - declined,
  };
}
