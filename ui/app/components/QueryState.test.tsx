import { describe, it, expect, beforeAll, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { AppRoot } from "@dynatrace/strato-components/core";
import { QueryState } from "./QueryState";

// jsdom doesn't implement window.matchMedia; AppRoot requires it for theme detection.
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

const child = <div data-testid="child">content</div>;

function renderWithRoot(ui: React.ReactElement) {
  return render(<AppRoot>{ui}</AppRoot>);
}

describe("QueryState", () => {
  it("shows loading state", () => {
    renderWithRoot(
      <QueryState isLoading error={null} records={[]}>
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("qs-loading")).toBeInTheDocument();
    expect(screen.queryByTestId("child")).not.toBeInTheDocument();
  });
  it("shows error state with the message", () => {
    renderWithRoot(
      <QueryState isLoading={false} error={new Error("boom")} records={[]}>
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("qs-error")).toHaveTextContent("boom");
  });
  it("shows empty state when there are no records", () => {
    renderWithRoot(
      <QueryState
        isLoading={false}
        error={null}
        records={[]}
        emptyMessage="nothing here"
      >
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("qs-empty")).toHaveTextContent("nothing here");
  });
  it("renders children when records are present", () => {
    render(
      <QueryState isLoading={false} error={null} records={[{ a: 1 }]}>
        {child}
      </QueryState>,
    );
    expect(screen.getByTestId("child")).toBeInTheDocument();
  });
});
