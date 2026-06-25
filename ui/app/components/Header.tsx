import React from "react";
import { Link } from "react-router-dom";
import { AppHeader } from "@dynatrace/strato-components-preview/layouts";

export const Header = () => {
  return (
    <AppHeader>
      <AppHeader.NavItems>
        <AppHeader.AppNavLink as={Link} to="/" />
        <AppHeader.NavItem as={Link} to="/">
          Order Inspector
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/payments">
          Payments
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/slow">
          Slow Orders
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/failures">
          Failures
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/flow">
          Flow
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/trends">
          Trends
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/items">
          Top Items
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/customers">
          Customers
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/remediation">
          Remediation
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/cost">
          Cost
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/traces">
          Traces
        </AppHeader.NavItem>
        <AppHeader.NavItem as={Link} to="/marked">
          Marked
        </AppHeader.NavItem>
      </AppHeader.NavItems>
    </AppHeader>
  );
};
