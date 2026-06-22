import React from "react";

interface State {
  failed: boolean;
}

// Renders its children, but if they throw (e.g. an app-state scope/limit issue
// in a non-essential feature), it renders nothing instead of crashing the app.
export class SafeBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(): void {
    // Intentionally swallowed: this wraps optional UI only.
  }

  render(): React.ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
