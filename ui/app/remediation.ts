import { functions } from "@dynatrace-sdk/app-utils";

export interface RemediationWrite {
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

// Calls the server-side `remediate` function (which ingests the bizevent).
export async function markRemediation(payload: RemediationWrite): Promise<void> {
  const res = await functions.call("remediate", { data: payload });
  const result = (await res.json()) as { ok?: boolean; status?: number; detail?: string };
  if (!result?.ok) {
    throw new Error(
      result?.detail ?? `Remediation write failed (HTTP ${result?.status ?? res.status})`,
    );
  }
}
