import { describe, it, expect } from "vitest";
import { stageEventsQuery } from "./stageEvents";

describe("stageEventsQuery", () => {
  it("always fetches order.attempt bizevents", () => {
    const q = stageEventsQuery("attempted");
    expect(q).toContain("fetch bizevents");
    expect(q).toContain('event.type == "order.attempt"');
  });
  it("adds no status filter for the attempted stage", () => {
    // The field projection still includes http.status_code; only the status
    // *filters* use toLong(...), which the attempted stage must not have.
    expect(stageEventsQuery("attempted")).not.toContain("toLong(http.status_code)");
  });
  it("filters 5xx for the failed_5xx stage", () => {
    expect(stageEventsQuery("failed_5xx")).toContain("toLong(http.status_code) >= 500");
  });
  it("filters the 4xx range for the failed_4xx stage", () => {
    expect(stageEventsQuery("failed_4xx")).toContain(
      "toLong(http.status_code) >= 400 and toLong(http.status_code) < 500",
    );
  });
  it("filters 201 for the created stage", () => {
    expect(stageEventsQuery("created")).toContain("toLong(http.status_code) == 201");
  });
});
