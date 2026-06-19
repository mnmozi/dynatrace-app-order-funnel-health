import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Paragraph } from "@dynatrace/strato-components/typography";
import { ProgressCircle } from "@dynatrace/strato-components/content";

interface QueryStateProps {
  isLoading: boolean;
  error: Error | null;
  records: unknown[];
  emptyMessage?: string;
  children: React.ReactNode;
}

export const QueryState = ({
  isLoading,
  error,
  records,
  emptyMessage = "No data for this timeframe.",
  children,
}: QueryStateProps) => {
  if (isLoading) {
    return (
      <Flex padding={16} data-testid="qs-loading">
        <ProgressCircle aria-label="Loading" />
      </Flex>
    );
  }
  if (error) {
    return (
      <Flex padding={16} data-testid="qs-error">
        <Paragraph>Query error: {error.message}</Paragraph>
      </Flex>
    );
  }
  if (!records || records.length === 0) {
    return (
      <Flex padding={16} data-testid="qs-empty">
        <Paragraph>{emptyMessage}</Paragraph>
      </Flex>
    );
  }
  return <>{children}</>;
};
