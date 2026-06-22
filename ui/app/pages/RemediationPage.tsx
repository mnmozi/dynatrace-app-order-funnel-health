import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { QueryState } from "../components/QueryState";
import { RemediationKpis } from "../components/RemediationKpis";
import { RemediationQueue } from "../components/RemediationQueue";
import { RemediationDetail } from "../components/RemediationDetail";
import { useRemediation } from "../hooks/useRemediation";
import { usePreferences } from "../hooks/usePreferences";
import { useTimeframe } from "../timeframe";
import type { QueueItem, RemediationOutcome, SlaTarget } from "../utils/remediation";

type Override = { status: "acked" | "resolved"; owner: string; outcome: RemediationOutcome | null };

const fieldStyle: React.CSSProperties = {
  background: "#1a2233",
  color: "#cdd7ea",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "4px 8px",
};

export const RemediationPage = () => {
  const { tf } = useTimeframe();
  const { items, error, isLoading } = useRemediation(tf.clause);
  const { prefs, setPref } = usePreferences();
  const [selected, setSelected] = useState<QueueItem | null>(null);
  const [overrides, setOverrides] = useState<Map<string, Override>>(new Map());
  const [showResolved, setShowResolved] = useState(false);

  const operator = prefs.operator ?? "me";
  const target: SlaTarget = { pct: prefs.slaPct ?? 95, windowMin: prefs.slaWindowMin ?? 30 };

  const effective = useMemo(
    () =>
      items.map((it) => {
        const o = overrides.get(it.refId);
        return o
          ? {
              ...it,
              status: o.status,
              owner: o.owner,
              outcome: o.outcome,
              resolvedAt: o.status === "resolved" ? new Date().toISOString() : it.resolvedAt,
            }
          : it;
      }),
    [items, overrides],
  );

  const visible = useMemo(
    () => (showResolved ? effective : effective.filter((i) => i.status !== "resolved")),
    [effective, showResolved],
  );

  const onActed = (refId: string, patch: Override) =>
    setOverrides((prev) => new Map(prev).set(refId, patch));

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="remediation-page">
      <Heading>Remediation Console</Heading>
      <Paragraph>
        Work the queue of failed (5xx) and declined orders ({tf.label.toLowerCase()}). Every Ack /
        Resolve writes an <code>orderxray.order.remediation</code> event to Grail; the KPIs are
        computed from those events.
      </Paragraph>

      <Flex flexDirection="row" gap={12} alignItems="center">
        <span style={{ color: "#8a96ab", fontSize: 12 }}>You</span>
        <input
          value={operator}
          onChange={(e) => setPref({ operator: e.target.value })}
          style={{ ...fieldStyle, width: 120 }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>SLA</span>
        <input
          type="number"
          value={target.pct}
          onChange={(e) => setPref({ slaPct: Number(e.target.value) })}
          style={{ ...fieldStyle, width: 64 }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>% within</span>
        <input
          type="number"
          value={target.windowMin}
          onChange={(e) => setPref({ slaWindowMin: Number(e.target.value) })}
          style={{ ...fieldStyle, width: 64 }}
        />
        <span style={{ color: "#8a96ab", fontSize: 12 }}>min</span>
        <label style={{ color: "#8a96ab", fontSize: 12, marginLeft: 12 }}>
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
          />{" "}
          show resolved
        </label>
      </Flex>

      <QueryState
        isLoading={isLoading}
        error={error}
        records={visible}
        emptyMessage="Queue is clear — no open failures or declines in this window."
      >
        <RemediationKpis items={effective} target={target} />
        <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <RemediationQueue items={visible} onSelect={setSelected} />
          </div>
          <div style={{ flex: "0 0 440px", position: "sticky", top: 16 }}>
            {selected ? (
              <RemediationDetail
                key={selected.refId}
                item={effective.find((i) => i.refId === selected.refId) ?? selected}
                operator={operator}
                onActed={onActed}
              />
            ) : (
              <div style={{ border: "1px dashed #3a4254", borderRadius: 8, padding: 16 }}>
                <Paragraph>Select a queue item to Ack or Resolve it.</Paragraph>
              </div>
            )}
          </div>
        </div>
      </QueryState>
    </Flex>
  );
};
