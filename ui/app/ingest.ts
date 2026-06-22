import { functions } from "@dynatrace-sdk/app-utils";

// Writes a custom business event into Grail (the "write-back" — apps can act,
// not just read). The browser can't call the ingest API directly (403), so this
// invokes the server-side app function `ingest-investigation`, which ingests
// with the app's identity. Queryable afterwards via:
//   fetch bizevents | filter event.type == "orderxray.order.investigated"
export async function markOrderInvestigated(
  orderId: number | null,
  traceId: string,
): Promise<void> {
  const res = await functions.call("ingest-investigation", {
    data: { orderId, traceId },
  });
  const result = (await res.json()) as {
    ok?: boolean;
    status?: number;
    detail?: string;
  };
  if (!result?.ok) {
    throw new Error(result?.detail ?? `Ingest failed (HTTP ${result?.status ?? res.status})`);
  }
}
