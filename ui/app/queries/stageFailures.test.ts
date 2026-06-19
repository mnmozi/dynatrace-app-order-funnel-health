import { describe, it, expect } from "vitest";
import { stageFailuresQuery } from "./stageFailures";

describe("stageFailuresQuery", () => {
  it("embeds the given route", () => {
    expect(stageFailuresQuery("/payments")).toContain("/payments");
  });
  it("filters to api-gateway WARN lines", () => {
    const q = stageFailuresQuery("/orders");
    expect(q).toContain('k8s.container.name == "api-gateway"');
    expect(q).toContain('loglevel == "WARN"');
  });
  it("strips embedded quotes from the route (injection guard)", () => {
    expect(stageFailuresQuery('/x"bad')).not.toContain('"bad"');
  });
});
