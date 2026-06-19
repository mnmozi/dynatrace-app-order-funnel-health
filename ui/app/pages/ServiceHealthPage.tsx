import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import { ServiceTable } from "../components/ServiceTable";
import { serviceHealthQuery, SERVICE_WINDOW_MINUTES } from "../queries/services";
import { buildServiceHealth, type ServiceMetricRow } from "../utils/services";

interface ServiceRecord {
  svc: string;
  reqTotal: number | string;
  failTotal: number | string;
  rtAvgUs: number | string;
}

export const ServiceHealthPage = () => {
  const { records, error, isLoading } = useDqlQuery<ServiceRecord>(serviceHealthQuery());
  const services = useMemo(() => {
    const rows: ServiceMetricRow[] = records.map((r) => ({
      svc: String(r.svc),
      reqTotal: Number(r.reqTotal),
      failTotal: Number(r.failTotal),
      rtAvgUs: Number(r.rtAvgUs),
    }));
    return buildServiceHealth(rows, SERVICE_WINDOW_MINUTES);
  }, [records]);

  return (
    <Flex flexDirection="column" padding={32} gap={16} data-testid="service-health-page">
      <Heading>Service Health</Heading>
      <Paragraph>
        OneAgent-detected services in the apps namespace, last {SERVICE_WINDOW_MINUTES}{" "}
        minutes.
      </Paragraph>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No service metrics in this timeframe."
      >
        <ServiceTable services={services} />
      </QueryState>
    </Flex>
  );
};
