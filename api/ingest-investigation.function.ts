import { httpClient } from "@dynatrace-sdk/http-client";

interface InvestigationPayload {
  orderId: number | null;
  traceId: string;
}

interface ResponseLike {
  status?: number;
  body?: (t?: string) => unknown;
}

// Runs server-side in the Dynatrace AppEngine runtime (NOT the browser), so it
// can call the business-events ingest API with the app's own identity. The
// scope that authorizes ingest is storage:events:write (not bizevents:write —
// Grail storage:* read scopes don't grant ingest). Writes one
// orderxray.order.investigated business event into Grail; queryable via:
//   fetch bizevents | filter event.type == "orderxray.order.investigated"
export default async function (payload: InvestigationPayload) {
  const orderId = payload?.orderId ?? null;
  const traceId = payload?.traceId ?? null;

  try {
    const res = await httpClient.send({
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
    return { ok: true, status: res.status, orderId };
  } catch (e) {
    // Always return (don't throw) so the UI can read a precise error detail.
    const err = e as { message?: string; response?: ResponseLike };
    let detail = err?.message ?? String(e);
    try {
      const b = err.response?.body?.("json") ?? err.response?.body?.("text");
      if (b) detail += ` — ${typeof b === "string" ? b : JSON.stringify(b)}`;
    } catch {
      /* ignore body-read failures */
    }
    return { ok: false, status: err.response?.status ?? 0, detail };
  }
}
