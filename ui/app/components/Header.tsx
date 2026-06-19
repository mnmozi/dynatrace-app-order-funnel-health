import React from "react";
import { Link } from "react-router-dom";
import { AppHeader } from "@dynatrace/strato-components-preview/layouts";

export const Header = () => {
  return (
    <AppHeader>
      <AppHeader.NavItems>
        <AppHeader.AppNavLink as={Link} to="/" />
        <AppHeader.NavItem as={Link} to="/">
          Order Funnel
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/services">
          Service Health
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/incidents">
          Incidents
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/kpis">
          Business KPIs
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/slos">
          SLOs
        </AppHeader.NavItem>
      </AppHeader.NavItems>
    </AppHeader>
  );
};
