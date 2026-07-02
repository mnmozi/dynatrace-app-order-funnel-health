import React, { useState } from "react";
import { showToast } from "@dynatrace/strato-components-preview/notifications";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text } from "@dynatrace/strato-components/typography";
import { markRemediation } from "../remediation";
import { writeActionSignals, escalateToDavis } from "../signals";
import { RemediationLogs } from "./RemediationLogs";
import type { QueueItem, RemediationOutcome } from "../utils/remediation";

const linkBtn =
  "cursor-pointer rounded-md border border-[#3a4254] bg-[#1a2233] px-2.5 py-1.5 text-[#9bb4ff]";

const OUTCOMES: RemediationOutcome[] = ["resolved", "refunded", "escalated", "wontfix"];

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Flex justifyContent="space-between" gap={16}>
    <Text>{label}</Text>
    {children}
  </Flex>
);

export const RemediationDetail = ({
  item,
  operator,
  onActed,
}: {
  item: QueueItem;
  operator: string;
  onActed: (
    refId: string,
    patch: { status: "acked" | "resolved"; owner: string; outcome: RemediationOutcome | null },
  ) => void;
}) => {
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<RemediationOutcome>("resolved");
  const [refund, setRefund] = useState("");
  const [busy, setBusy] = useState(false);

  const write = async (status: "acked" | "resolved", out: RemediationOutcome | null) => {
    setBusy(true);
    try {
      await markRemediation({
        refId: item.refId,
        orderId: item.orderId,
        traceId: item.traceId,
        reason: item.reason,
        status,
        outcome: out,
        owner: operator,
        note: note.trim() || null,
        refundAmount: out === "refunded" && refund ? Number(refund) : null,
        value: item.value,
      });
      onActed(item.refId, { status, owner: operator, outcome: out });
      showToast({
        title: status === "acked" ? "Acknowledged" : "Resolved",
        message: `${item.refId} written to Grail`,
        type: "success",
      });
      // Companion signals: an audit LOG line + KPI METRICS for the same action.
      // Best-effort — surface failures so missing write scopes are visible.
      void writeActionSignals(item, status, out, operator, note.trim() || null).catch((e) =>
        showToast({
          title: "Log/metric signal failed",
          message: e instanceof Error ? e.message : String(e),
          type: "critical",
        }),
      );
    } catch (e) {
      showToast({
        title: "Write failed",
        message: e instanceof Error ? e.message : String(e),
        type: "critical",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#3a4254] p-4" data-testid="remediation-detail">
      <Flex flexDirection="column" gap={12}>
        <Heading level={4}>
          {item.orderId !== null ? `Order ${item.orderId}` : `Trace ${item.traceId.slice(0, 12)}`}
        </Heading>
        <Flex flexDirection="column" gap={4}>
          <Row label="Reason">
            <Text>{item.reason === "failed_5xx" ? "Failed 5xx" : "Declined"}</Text>
          </Row>
          <Row label="Value">
            <Text>{item.value === null ? "—" : `$${item.value.toFixed(2)}`}</Text>
          </Row>
          <Row label="Customer">
            <Text>{item.customer ?? "—"}</Text>
          </Row>
          <Row label="Status">
            <Text>
              {item.status}
              {item.owner ? ` · ${item.owner}` : ""}
            </Text>
          </Row>
        </Flex>

        <textarea
          placeholder="Note (optional)…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          style={{
            background: "#1a2233",
            color: "#cdd7ea",
            border: "1px solid #3a4254",
            borderRadius: 6,
            padding: 8,
          }}
        />

        <Flex flexDirection="row" gap={8} alignItems="center">
          <button
            type="button"
            className={linkBtn}
            disabled={busy || item.status !== "new"}
            onClick={() => write("acked", null)}
          >
            Ack
          </button>
          <select
            value={outcome}
            onChange={(e) => setOutcome(e.target.value as RemediationOutcome)}
            style={{
              background: "#1a2233",
              color: "#cdd7ea",
              border: "1px solid #3a4254",
              borderRadius: 6,
              padding: "5px 8px",
            }}
          >
            {OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          {outcome === "refunded" && (
            <input
              type="number"
              placeholder="refund $"
              value={refund}
              onChange={(e) => setRefund(e.target.value)}
              style={{
                width: 90,
                background: "#1a2233",
                color: "#cdd7ea",
                border: "1px solid #3a4254",
                borderRadius: 6,
                padding: "5px 8px",
              }}
            />
          )}
          <button
            type="button"
            className={linkBtn}
            disabled={busy || item.status === "resolved"}
            onClick={() => write("resolved", outcome)}
          >
            Resolve
          </button>
          <button
            type="button"
            className={linkBtn}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await escalateToDavis(item, operator, note.trim() || null);
                showToast({
                  title: "Escalated to Davis",
                  message: "CUSTOM_ALERT raised — check the Problems app",
                  type: "success",
                });
              } catch (e) {
                showToast({
                  title: "Escalation failed",
                  message: e instanceof Error ? e.message : String(e),
                  type: "critical",
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            Escalate 🚨
          </button>
        </Flex>
        {busy && <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>Writing…</Paragraph>}

        <RemediationLogs item={item} />
      </Flex>
    </div>
  );
};
