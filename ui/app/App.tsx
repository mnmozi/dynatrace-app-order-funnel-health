import { Page } from "@dynatrace/strato-components-preview/layouts";
import { ToastContainer } from "@dynatrace/strato-components-preview/notifications";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { OnboardingModal } from "./components/OnboardingModal";
import { SafeBoundary } from "./components/SafeBoundary";
import { OrderInspectorPage } from "./pages/OrderInspectorPage";
import { PaymentOutcomesPage } from "./pages/PaymentOutcomesPage";
import { SlowOrdersPage } from "./pages/SlowOrdersPage";
import { FailureTriagePage } from "./pages/FailureTriagePage";
import { StarterPage } from "./pages/StarterPage";

export const App = () => {
  return (
    <>
      <Page>
        <Page.Header>
          <Header />
        </Page.Header>
        <Page.Main>
          <Routes>
            <Route path="/" element={<OrderInspectorPage />} />
            <Route path="/payments" element={<PaymentOutcomesPage />} />
            <Route path="/slow" element={<SlowOrdersPage />} />
            <Route path="/failures" element={<FailureTriagePage />} />
            <Route path="/starter" element={<StarterPage />} />
          </Routes>
        </Page.Main>
      </Page>
      <ToastContainer />
      <SafeBoundary>
        <OnboardingModal />
      </SafeBoundary>
    </>
  );
};
