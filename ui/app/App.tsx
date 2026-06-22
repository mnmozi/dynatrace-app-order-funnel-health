import { Page } from "@dynatrace/strato-components-preview/layouts";
import { ToastContainer } from "@dynatrace/strato-components-preview/notifications";
import { DqlQueryParamsProvider } from "@dynatrace-sdk/react-hooks";
import React, { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { OnboardingModal } from "./components/OnboardingModal";
import { SafeBoundary } from "./components/SafeBoundary";
import {
  TimeframeContext,
  TimeframeSelect,
  DEFAULT_TIMEFRAME,
  type TimeframeOption,
} from "./timeframe";
import { OrderInspectorPage } from "./pages/OrderInspectorPage";
import { PaymentOutcomesPage } from "./pages/PaymentOutcomesPage";
import { SlowOrdersPage } from "./pages/SlowOrdersPage";
import { FailureTriagePage } from "./pages/FailureTriagePage";
import { StarterPage } from "./pages/StarterPage";

export const App = () => {
  const [tf, setTf] = useState<TimeframeOption>(DEFAULT_TIMEFRAME);

  return (
    <TimeframeContext.Provider value={{ tf, setTf }}>
      <Page>
        <Page.Header>
          <Header />
        </Page.Header>
        <Page.Main>
          <div style={{ padding: "12px 32px 0" }}>
            <TimeframeSelect />
          </div>
          <DqlQueryParamsProvider
            defaultTimeframeStart={tf.start}
            defaultTimeframeEnd={tf.end}
          >
            <Routes>
              <Route path="/" element={<OrderInspectorPage />} />
              <Route path="/payments" element={<PaymentOutcomesPage />} />
              <Route path="/slow" element={<SlowOrdersPage />} />
              <Route path="/failures" element={<FailureTriagePage />} />
              <Route path="/starter" element={<StarterPage />} />
            </Routes>
          </DqlQueryParamsProvider>
        </Page.Main>
      </Page>
      <ToastContainer />
      <SafeBoundary>
        <OnboardingModal />
      </SafeBoundary>
    </TimeframeContext.Provider>
  );
};
