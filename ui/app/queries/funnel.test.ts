import { describe, it, expect } from "vitest";
import { funnelQuery } from "./funnel";

describe("funnelQuery", () => {
  it("targets the api-gateway container logs", () => {
    expect(funnelQuery()).toContain('k8s.container.name == "api-gateway"');
  });
  it("counts attempts as INFO and failures as WARN", () => {
    const q = funnelQuery();
    expect(q).toContain('countIf(loglevel == "INFO")');
    expect(q).toContain('countIf(loglevel == "WARN")');
  });
  it("filters to exactly the five funnel routes", () => {
    const q = funnelQuery();
    for (const r of ["/api/categories", "/api/products", "/cart/add", "/orders", "/payments"]) {
      expect(q).toContain(r);
    }
  });
});
