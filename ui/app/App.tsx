import { Page } from "@dynatrace/strato-components-preview/layouts";
import { ToastContainer } from "@dynatrace/strato-components-preview/notifications";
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
import { OrderFlowPage } from "./pages/OrderFlowPage";
import { TrendsPage } from "./pages/TrendsPage";
import { TopItemsPage } from "./pages/TopItemsPage";
import { CustomersPage } from "./pages/CustomersPage";
import { RemediationPage } from "./pages/RemediationPage";
import { CostPage } from "./pages/CostPage";
import { TracesPage } from "./pages/TracesPage";
import { MarkedPage } from "./pages/MarkedPage";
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
          <Routes>
            <Route path="/" element={<OrderInspectorPage />} />
            <Route path="/payments" element={<PaymentOutcomesPage />} />
            <Route path="/slow" element={<SlowOrdersPage />} />
            <Route path="/failures" element={<FailureTriagePage />} />
            <Route path="/flow" element={<OrderFlowPage />} />
            <Route path="/trends" element={<TrendsPage />} />
            <Route path="/items" element={<TopItemsPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/remediation" element={<RemediationPage />} />
            <Route path="/cost" element={<CostPage />} />
            <Route path="/traces" element={<TracesPage />} />
            <Route path="/marked" element={<MarkedPage />} />
            <Route path="/starter" element={<StarterPage />} />
          </Routes>
        </Page.Main>
      </Page>
      <ToastContainer />
      <SafeBoundary>
        <OnboardingModal />
      </SafeBoundary>
    </TimeframeContext.Provider>
  );
};
