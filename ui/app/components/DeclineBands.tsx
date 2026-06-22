import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { declineBandsQuery } from "../queries/orders";
import { toNum } from "../utils/orders";

const ORDER = ["< $50", "$50–100", "$100–150", "$150+"];

interface BandRow {
  band: string;
  total: number | string;
  declined: number | string;
  declinedValue: number | string;
  declineRate: number | string;
}

// True-window decline analysis bucketed by order value (server-side aggregate).
export const DeclineBands = ({ clause }: { clause: string }) => {
  const { records, error, isLoading } = useDqlQuery<BandRow>(declineBandsQuery(clause));

  const bands = useMemo(
    () =>
      records
        .map((r) => ({
          band: String(r.band),
          total: toNum(r.total) ?? 0,
          declined: toNum(r.declined) ?? 0,
          declinedValue: toNum(r.declinedValue) ?? 0,
          declineRate: toNum(r.declineRate) ?? 0,
        }))
        .sort((a, b) => ORDER.indexOf(a.band) - ORDER.indexOf(b.band)),
    [records],
  );

  if (isLoading || error || bands.length === 0) return null;
  const maxRate = Math.max(...bands.map((b) => b.declineRate), 0.01);
  const lostValue = bands.reduce((s, b) => s + b.declinedValue, 0);

  return (
    <Flex flexDirection="column" gap={8}>
      <Heading level={5}>Declines by order value</Heading>
      <Paragraph style={{ color: "#8a96ab", fontSize: 12 }}>
        The demo emits no decline reason, so declines are broken down by the dimension we do
        have — order value. $
        {lostValue.toLocaleString(undefined, { maximumFractionDigits: 0 })} of declined value in
        window (true-window aggregate).
      </Paragraph>
      <Flex flexDirection="column" gap={6}>
        {bands.map((b) => (
          <div key={b.band} className="flex items-center gap-3">
            <div className="w-24 shrink-0 text-right text-[#cdd7ea]">{b.band}</div>
            <div className="relative h-6 flex-1 rounded bg-[#1a2233]">
              <div
                className="absolute inset-y-0 left-0 rounded bg-[#c4314b]"
                style={{ width: `${(b.declineRate / maxRate) * 100}%` }}
              />
            </div>
            <div className="w-60 shrink-0 text-xs text-[#8a96ab]">
              {b.declineRate.toFixed(1)}% · {b.declined}/{b.total} · $
              {b.declinedValue.toLocaleString(undefined, { maximumFractionDigits: 0 })} lost
            </div>
          </div>
        ))}
      </Flex>
    </Flex>
  );
};
