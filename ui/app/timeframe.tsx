import React, { createContext, useContext } from "react";

export interface TimeframeOption {
  label: string;
  start: string; // DQL expression fed to defaultTimeframeStart
  end: string;
}

export const TIMEFRAMES: TimeframeOption[] = [
  { label: "Last 15 minutes", start: "now()-15m", end: "now()" },
  { label: "Last 1 hour", start: "now()-1h", end: "now()" },
  { label: "Last 3 hours", start: "now()-3h", end: "now()" },
  { label: "Last 6 hours", start: "now()-6h", end: "now()" },
  { label: "Last 12 hours", start: "now()-12h", end: "now()" },
  { label: "Last 24 hours", start: "now()-24h", end: "now()" },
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
