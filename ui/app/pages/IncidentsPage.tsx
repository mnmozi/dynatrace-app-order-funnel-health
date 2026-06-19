import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading } from "@dynatrace/strato-components/typography";
import { DataTable } from "@dynatrace/strato-components-preview/tables";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "../components/QueryState";
import {
  activeProblemsQuery,
  serviceNamesQuery,
  errorFeedQuery,
  ERROR_FEED_WINDOW_MINUTES,
} from "../queries/incidents";
import {
  buildProblems,
  buildServiceNameMap,
  truncate,
  type ProblemRecord,
  type ServiceNameRow,
  type EnrichedProblem,
} from "../utils/incidents";

interface ErrorRow {
  "k8s.container.name": string;
  cnt: number | string;
  sample: string;
}

interface ErrorDisplayRow {
  container: string;
  count: number;
  sample: string;
}

const problemColumns = [
  { id: "displayId", header: "Problem", accessor: "displayId" as keyof EnrichedProblem },
  { id: "title", header: "Title", accessor: "title" as keyof EnrichedProblem },
  { id: "category", header: "Type", accessor: "category" as keyof EnrichedProblem },
  { id: "services", header: "Affected", accessor: "services" as keyof EnrichedProblem },
  {
    id: "durationMin",
    header: "Duration (min)",
    accessor: (r: EnrichedProblem) => String(r.durationMin),
  },
];

const errorColumns = [
  { id: "container", header: "Container", accessor: "container" as keyof ErrorDisplayRow },
  { id: "count", header: "Errors", accessor: (r: ErrorDisplayRow) => String(r.count) },
  { id: "sample", header: "Sample", accessor: "sample" as keyof ErrorDisplayRow },
];

export const IncidentsPage = () => {
  const problemsQ = useDqlQuery<ProblemRecord>(activeProblemsQuery());
  const namesQ = useDqlQuery<ServiceNameRow>(serviceNamesQuery());
  const errorsQ = useDqlQuery<ErrorRow>(errorFeedQuery());

  const nameMap = useMemo(
    () => buildServiceNameMap(namesQ.records),
    [namesQ.records],
  );
  const problems = useMemo(
    () => buildProblems(problemsQ.records, nameMap, Date.now()),
    [problemsQ.records, nameMap],
  );
  const errorRows = useMemo<ErrorDisplayRow[]>(
    () =>
      errorsQ.records.map((r) => ({
        container: String(r["k8s.container.name"] ?? "—"),
        count: Number(r.cnt),
        sample: truncate(String(r.sample ?? "")),
      })),
    [errorsQ.records],
  );

  return (
    <Flex flexDirection="column" padding={32} gap={24} data-testid="incidents-page">
      <Heading>Incidents</Heading>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Open problems</Heading>
        <QueryState
          isLoading={problemsQ.isLoading}
          error={problemsQ.error}
          records={problemsQ.records}
          emptyMessage="No open Davis problems."
        >
          <DataTable data={problems} columns={problemColumns} rowId={(r) => r.displayId} />
        </QueryState>
      </Flex>

      <Flex flexDirection="column" gap={8}>
        <Heading level={3}>Recent errors (last {ERROR_FEED_WINDOW_MINUTES}m)</Heading>
        <QueryState
          isLoading={errorsQ.isLoading}
          error={errorsQ.error}
          records={errorsQ.records}
          emptyMessage="No error logs in this window."
        >
          <DataTable data={errorRows} columns={errorColumns} rowId={(r) => r.container} />
        </QueryState>
      </Flex>
    </Flex>
  );
};
