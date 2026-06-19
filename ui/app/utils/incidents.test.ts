import { describe, it, expect } from "vitest";
import {
  severityFromCategory,
  buildServiceNameMap,
  buildProblems,
  truncate,
  type ProblemRecord,
  type ServiceNameRow,
} from "./incidents";

describe("severityFromCategory", () => {
  it("maps ERROR and SLOWDOWN, else other", () => {
    expect(severityFromCategory("ERROR")).toBe("error");
    expect(severityFromCategory("SLOWDOWN")).toBe("slowdown");
    expect(severityFromCategory("RESOURCE")).toBe("other");
  });
});

describe("buildServiceNameMap", () => {
  it("builds an id->name lookup", () => {
    const rows: ServiceNameRow[] = [
      { id: "SERVICE-1", name: "api-gateway" },
      { id: "SERVICE-2", name: "order-service" },
    ];
    expect(buildServiceNameMap(rows)).toEqual({
      "SERVICE-1": "api-gateway",
      "SERVICE-2": "order-service",
    });
  });
});

describe("buildProblems", () => {
  const nowMs = Date.parse("2026-06-20T00:10:00.000Z");
  const problems: ProblemRecord[] = [
    {
      display_id: "P-1",
      "event.name": "Failure rate increase",
      "event.category": "ERROR",
      affected_entity_ids: ["SERVICE-1"],
      "event.start": "2026-06-20T00:00:00.000Z",
    },
  ];

  it("resolves affected service names from the map", () => {
    const out = buildProblems(problems, { "SERVICE-1": "api-gateway" }, nowMs);
    expect(out[0].services).toBe("api-gateway");
  });

  it("falls back to the raw id when unresolved", () => {
    const out = buildProblems(problems, {}, nowMs);
    expect(out[0].services).toBe("SERVICE-1");
  });

  it("computes duration in whole minutes", () => {
    const out = buildProblems(problems, {}, nowMs);
    expect(out[0].durationMin).toBe(10);
  });

  it("carries the title and severity", () => {
    const out = buildProblems(problems, {}, nowMs);
    expect(out[0].title).toBe("Failure rate increase");
    expect(out[0].severity).toBe("error");
  });

  it("shows an em dash when there are no affected entities", () => {
    const out = buildProblems(
      [{ ...problems[0], affected_entity_ids: [] }],
      {},
      nowMs,
    );
    expect(out[0].services).toBe("—");
  });
});

describe("truncate", () => {
  it("leaves short strings untouched", () => {
    expect(truncate("short", 140)).toBe("short");
  });
  it("truncates long strings with an ellipsis", () => {
    const out = truncate("x".repeat(200), 10);
    expect(out.length).toBe(10);
    expect(out.endsWith("…")).toBe(true);
  });
});
