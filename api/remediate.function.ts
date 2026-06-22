import { httpClient } from "@dynatrace-sdk/http-client";

interface RemediationPayload {
  refId: string;
  orderId: number | null;
  traceId: string;
  reason: string;
  status: "acked" | "resolved";
  outcome: string | null;
  owner: string;
  note: string | null;
  refundAmount: number | null;
  value: number | null;
}

interface ResponseLike {
  status?: number;
  body?: (t?: string) => unknown;
}

// Server-side (AppEngine) so it can ingest with the app's storage:events:write.
// Writes one orderxray.order.remediation bizevent into Grail.
export default async function (payload: RemediationPayload) {
  try {
    const res = await httpClient.send({
      url: "/platform/classic/environment-api/v2/bizevents/ingest",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: {
        "event.provider": "order-xray-app",
        "event.type": "orderxray.order.remediation",
        "ref.id": payload.refId,
        "order.id": payload.orderId,
        "trace_id": payload.traceId,
        "remediation.reason": payload.reason,
        "remediation.status": payload.status,
        "remediation.outcome": payload.outcome,
        "remediation.owner": payload.owner,
        "remediation.note": payload.note,
        "remediation.refund_amount": payload.refundAmount,
        "order.value": payload.value,
      },
    });
    return { ok: true, status: res.status };
  } catch (e) {
    const err = e as { message?: string; response?: ResponseLike };
    let detail = err?.message ?? String(e);
    try {
      const b = err.response?.body?.("json") ?? err.response?.body?.("text");
      if (b) detail += ` — ${typeof b === "string" ? b : JSON.stringify(b)}`;
    } catch {
      /* ignore */
    }
    return { ok: false, status: err.response?.status ?? 0, detail };
  }
}
