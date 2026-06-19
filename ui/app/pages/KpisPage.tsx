import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";

export const KpisPage = () => (
  <Flex flexDirection="column" padding={32} gap={8} data-testid="kpis-page">
    <Heading>Business KPIs</Heading>
    <Paragraph>Coming soon — conversion and checkout trends over time.</Paragraph>
  </Flex>
);
