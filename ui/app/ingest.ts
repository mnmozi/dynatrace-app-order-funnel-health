import { httpClient } from "@dynatrace-sdk/http-client";

interface ResponseLike {
  status?: number;
  body?: (t?: string) => unknown;
}

// Writes a custom business event into Grail (the "write-back" — apps can act,
// not just read). Queryable afterwards via:
//   fetch bizevents | filter event.type == "orderxray.order.investigated"
export async function markOrderInvestigated(
  orderId: number | null,
  traceId: string,
): Promise<void> {
  try {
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
  } catch (e) {
    // Surface the response body — Dynatrace 403s name the required scope there.
    const err = e as { message?: string; response?: ResponseLike };
    let detail = err?.message ?? String(e);
    try {
      const b = err.response?.body?.("json") ?? err.response?.body?.("text");
      if (b) detail += ` — ${typeof b === "string" ? b : JSON.stringify(b)}`;
    } catch {
      /* ignore body-read failures */
    }
    throw new Error(detail);
  }
}
