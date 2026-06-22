import React, { createContext, useContext } from "react";

export interface TimeframeOption {
  label: string;
  from: string; // DQL expression embedded in the query's `from:` clause
}

export const TIMEFRAMES: TimeframeOption[] = [
  { label: "Last 15 minutes", from: "now()-15m" },
  { label: "Last 1 hour", from: "now()-1h" },
  { label: "Last 3 hours", from: "now()-3h" },
  { label: "Last 6 hours", from: "now()-6h" },
  { label: "Last 12 hours", from: "now()-12h" },
  { label: "Last 24 hours", from: "now()-24h" },
];

export const DEFAULT_TIMEFRAME = TIMEFRAMES[1]; // Last 1 hour

interface TimeframeCtx {
  tf: TimeframeOption;
  setTf: (t: TimeframeOption) => void;
}

export const TimeframeContext = createContext<TimeframeCtx>({
  tf: DEFAULT_TIMEFRAME,
  setTf: () => undefined,
});

export const useTimeframe = (): TimeframeCtx => useContext(TimeframeContext);

const selectStyle: React.CSSProperties = {
  background: "#1a2233",
  color: "#cdd7ea",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "5px 8px",
  cursor: "pointer",
};

export const TimeframeSelect = () => {
  const { tf, setTf } = useTimeframe();
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }} data-testid="timeframe-select">
      <span style={{ color: "#8a96ab", fontSize: 13 }}>Timeframe</span>
      <select
        value={tf.label}
        onChange={(e) => {
          const next = TIMEFRAMES.find((t) => t.label === e.target.value);
          if (next) setTf(next);
        }}
        style={selectStyle}
      >
        {TIMEFRAMES.map((t) => (
          <option key={t.label} value={t.label}>
            {t.label}
          </option>
        ))}
      </select>
    </div>
  );
};
