import { httpClient } from "@dynatrace-sdk/http-client";

// Writes a custom business event into Grail (the "write-back" — apps can act,
// not just read). Queryable afterwards via:
//   fetch bizevents | filter event.type == "orderxray.order.investigated"
export async function markOrderInvestigated(
  orderId: number | null,
  traceId: string,
): Promise<void> {
  await httpClient.send({
    url: "/platform/classic/environment-api/v2/bizevents/ingest",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: {
      "event.provider": "order-xray-app",
      "event.type": "orderxray.order.investigated",
      "order.id": orderId,
      "trace_id": traceId,
      "investigated.source": "order-xray",
    },
  });
}
