import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";

export const SlosPage = () => (
  <Flex flexDirection="column" padding={32} gap={8} data-testid="slos-page">
    <Heading>SLOs</Heading>
    <Paragraph>Coming soon — order success rate and order latency p95.</Paragraph>
  </Flex>
);
