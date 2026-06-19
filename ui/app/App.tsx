import { Page } from "@dynatrace/strato-components-preview/layouts";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { OrderFunnelPage } from "./pages/OrderFunnelPage";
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
          <Route path="/starter" element={<StarterPage />} />
        </Routes>
      </Page.Main>
    </Page>
  );
};
