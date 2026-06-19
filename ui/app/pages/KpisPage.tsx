import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import {
  TimeseriesChart,
  convertToTimeseries,
} from "@dynatrace/strato-components-preview/charts";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { orderTrendQuery, eventMixQuery, KPI_WINDOW_HOURS } from "../queries/kpis";
import { windowConversion } from "../utils/kpis";

interface TrendRecord {
  attempted: number[];
  created: number[];
  failed: number[];
}

interface MixRow {
  "event.type": string;
  "event.category": string;
  cnt: number | string;
}

interface MixDisplay {
  type: string;
  category: string;
  count: number;
}

const mixColumns = [
  { id: "type", header: "Event type", accessor: "type" as keyof MixDisplay },
  { id: "category", header: "Category", accessor: "category" as keyof MixDisplay },
  { id: "count", header: "Count", accessor: (r: MixDisplay) => String(r.count) },
];

export const KpisPage = () => {
  const trendQ = useDqlQuery<TrendRecord>(orderTrendQuery());
  const mixQ = useDqlQuery<MixRow>(eventMixQuery());

  const conversion = useMemo(() => {
    const rec = trendQ.records[0];
    return rec ? windowConversion(rec.created ?? [], rec.attempted ?? []) : 0;
  }, [trendQ.records]);

  const chart = useMemo(
    () =>
      trendQ.records.length
        ? convertToTimeseries(
            trendQ.records as unknown as Parameters<typeof convertToTimeseries>[0],
            trendQ.types as unknown as Parameters<typeof convertToTimeseries>[1],
          )
        : [],
    [trendQ.records, trendQ.types],
  );

  const mixRows = useMemo<MixDisplay[]>(
    () =>
      mixQ.records.map((r) => ({
        type: String(r["event.type"]),
        category: String(r["event.category"]),
        count: Number(r.cnt),
      })),
    [mixQ.records],
  );

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="kpis-page">
      <Heading>Business KPIs</Heading>
      <Paragraph data-testid="kpi-conversion">
        Order conversion (last {KPI_WINDOW_HOURS}h): {conversion.toFixed(1)}%
      </Paragraph>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Order attempts over time</Heading>
        <QueryState
          isLoading={trendQ.isLoading}
          error={trendQ.error}
          records={trendQ.records}
          emptyMessage="No order events in this window."
        >
          <TimeseriesChart data={chart} variant="line" gapPolicy="connect" />
        </QueryState>
      </Flex>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Event mix</Heading>
        <QueryState
          isLoading={mixQ.isLoading}
          error={mixQ.error}
          records={mixQ.records}
          emptyMessage="No business events in this window."
        >
          <DataTable
            data={mixRows}
            columns={mixColumns}
            rowId={(r) => `${r.type}-${r.category}`}
          />
        </QueryState>
      </Flex>
    </Flex>
  );
};
