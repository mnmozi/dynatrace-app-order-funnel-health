import React, { useState } from "react";
import { Modal } from "@dynatrace/strato-components-preview/overlays";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { usePreferences } from "../hooks/usePreferences";

// First-run welcome popup, shown once per user (remembered in app-state).
export const OnboardingModal = () => {
  const { prefs, setPref, loaded } = usePreferences();
  const [dismissed, setDismissed] = useState(false);

  const show = loaded && !prefs.onboarded && !dismissed;
  const close = () => {
    setDismissed(true);
    setPref({ onboarded: true });
  };

  return (
    <Modal title="Welcome to Order X-Ray" show={show} onDismiss={close} dismissible>
      <Flex flexDirection="column" gap={8}>
        <Paragraph>
          Order X-Ray reconstructs individual orders from api-gateway logs and lets you
          drill into each one&apos;s lifecycle — things a dashboard can&apos;t do.
        </Paragraph>
        <Heading level={6}>The tabs</Heading>
        <Paragraph>
          • <strong>Order Inspector</strong> — the live order tape; click any order
          (heatmap cell or row) for its full detail.
        </Paragraph>
        <Paragraph>
          • <strong>Payments</strong> — approved vs declined.
        </Paragraph>
        <Paragraph>
          • <strong>Slow Orders</strong> — latency outliers by request duration.
        </Paragraph>
        <Paragraph>
          • <strong>Failures</strong> — failed orders + root-cause reasons from the logs.
        </Paragraph>
        <Paragraph>
          Tip: flip <strong>Go live</strong> on the Inspector for real-time updates and
          failure toasts.
        </Paragraph>
      </Flex>
    </Modal>
  );
};
