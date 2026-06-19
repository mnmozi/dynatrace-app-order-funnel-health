import { describe, it, expect } from "vitest";
import { funnelQuery } from "./funnel";

describe("funnelQuery", () => {
  it("fetches business events, not logs", () => {
    expect(funnelQuery()).toContain("fetch bizevents");
  });
  it("filters to the order.attempt event type", () => {
    expect(funnelQuery()).toContain('event.type == "order.attempt"');
  });
  it("slices by status code: 201, 4xx, and 5xx", () => {
    const q = funnelQuery();
    expect(q).toContain("countIf(toLong(http.status_code) == 201)");
    expect(q).toContain("toLong(http.status_code) >= 400 and toLong(http.status_code) < 500");
    expect(q).toContain("countIf(toLong(http.status_code) >= 500)");
  });
});
