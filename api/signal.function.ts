import { httpClient } from "@dynatrace-sdk/http-client";

// One server-side writer for the three non-bizevent Grail signal types. Which
// table you write to is decided by the ingest endpoint:
//   log    → /logs/ingest    → fetch logs        (audit trail)
//   metric → /metrics/ingest → timeseries        (chartable/alertable KPIs)
//   event  → /events/ingest  → fetch events      (Davis events; CUSTOM_ALERT opens a problem)
// Scopes: storage:logs:write, storage:metrics:write, storage:events:write —
// each must ALSO be granted via a bound IAM policy or the gateway 403s.
type SignalPayload =
  | { kind: "log"; fields: Record<string, unknown> }
  | { kind: "metric"; lines: string[] }
  | {
      kind: "event";
      title: string;
      eventType?: string;
      properties?: Record<string, string>;
    };

interface ResponseLike {
  status?: number;
  body?: (t?: string) => unknown;
}

export default async function (payload: SignalPayload) {
  try {
    let res;
    if (payload.kind === "log") {
      res = await httpClient.send({
        url: "/platform/classic/environment-api/v2/logs/ingest",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: [payload.fields],
      });
    } else if (payload.kind === "metric") {
      // Metrics ingest takes line protocol as text/plain, not JSON.
      res = await httpClient.send({
        url: "/platform/classic/environment-api/v2/metrics/ingest",
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: payload.lines.join("\n"),
        requestBodyType: "text",
      });
    } else {
      res = await httpClient.send({
        url: "/platform/classic/environment-api/v2/events/ingest",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: {
          eventType: payload.eventType ?? "CUSTOM_ALERT",
          title: payload.title,
          properties: payload.properties ?? {},
        },
      });
    }
    return { ok: true, status: res.status, kind: payload.kind };
  } catch (e) {
    // Surface the response body — 403s name the missing scope/permission there.
    const err = e as { message?: string; response?: ResponseLike };
    let detail = err?.message ?? String(e);
    try {
      const b = err.response?.body?.("json") ?? err.response?.body?.("text");
      if (b) detail += ` — ${typeof b === "string" ? b : JSON.stringify(b)}`;
    } catch {
      /* ignore body-read failures */
    }
    return { ok: false, status: err.response?.status ?? 0, kind: payload.kind, detail };
  }
}
