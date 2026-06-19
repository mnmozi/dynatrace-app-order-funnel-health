import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";

export const IncidentsPage = () => (
  <Flex flexDirection="column" padding={32} gap={8} data-testid="incidents-page">
    <Heading>Incidents</Heading>
    <Paragraph>Coming soon — open Davis problems and recent error logs.</Paragraph>
  </Flex>
);
