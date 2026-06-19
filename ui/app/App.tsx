import { Page } from "@dynatrace/strato-components-preview/layouts";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { OrderFunnelPage } from "./pages/OrderFunnelPage";
import { ServiceHealthPage } from "./pages/ServiceHealthPage";
import { IncidentsPage } from "./pages/IncidentsPage";
import { KpisPage } from "./pages/KpisPage";
import { SlosPage } from "./pages/SlosPage";
import { StarterPage } from "./pages/StarterPage";

export const App = () => {
  return (
    <Page>
      <Page.Header>
        <Header />
      </Page.Header>
      <Page.Main>
        <Routes>
          <Route path="/" element={<OrderFunnelPage />} />
          <Route path="/services" element={<ServiceHealthPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/kpis" element={<KpisPage />} />
          <Route path="/slos" element={<SlosPage />} />
          <Route path="/starter" element={<StarterPage />} />
        </Routes>
      </Page.Main>
    </Page>
  );
};
