import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";

// Starter page: clone this file, add a <Route> in App.tsx and a nav item in
// Header.tsx, then add a query in queries/ and render it with
// useDqlQuery + <QueryState>. See README.md.
export const StarterPage = () => {
  return (
    <Flex flexDirection="column" padding={32} data-testid="starter-page">
      <Heading>New feature</Heading>
      <Paragraph>Clone this page to start a new view.</Paragraph>
    </Flex>
  );
};
