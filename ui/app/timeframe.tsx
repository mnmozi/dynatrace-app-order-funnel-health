import React, { createContext, useContext, useState } from "react";

export interface TimeframeOption {
  label: string;
  // Full DQL timeframe clause, e.g. `from:now()-1h` or
  // `from:"2026-06-15T00:00:00Z", to:"2026-06-20T23:59:59Z"`.
  clause: string;
}

export const PRESETS: TimeframeOption[] = [
  { label: "Last 15 minutes", clause: "from:now()-15m" },
  { label: "Last 1 hour", clause: "from:now()-1h" },
  { label: "Last 3 hours", clause: "from:now()-3h" },
  { label: "Last 6 hours", clause: "from:now()-6h" },
  { label: "Last 12 hours", clause: "from:now()-12h" },
  { label: "Last 24 hours", clause: "from:now()-24h" },
];

export const DEFAULT_TIMEFRAME = PRESETS[1]; // Last 1 hour

interface TimeframeCtx {
  tf: TimeframeOption;
  setTf: (t: TimeframeOption) => void;
}

export const TimeframeContext = createContext<TimeframeCtx>({
  tf: DEFAULT_TIMEFRAME,
  setTf: () => undefined,
});

export const useTimeframe = (): TimeframeCtx => useContext(TimeframeContext);

// Build a custom absolute-range timeframe from two datetime-local strings
// ("YYYY-MM-DDTHH:MM", treated as UTC). Falls back to whole-day if only a date.
export function customTimeframe(from: string, to: string): TimeframeOption {
  const iso = (v: string, end: boolean): string =>
    v.includes("T") ? `${v}:00Z` : `${v}T${end ? "23:59:59" : "00:00:00"}Z`;
  return {
    label: `${from.replace("T", " ")} → ${to.replace("T", " ")}`,
    clause: `from:"${iso(from, false)}", to:"${iso(to, true)}"`,
  };
}

const selectStyle: React.CSSProperties = {
  background: "#1a2233",
  color: "#cdd7ea",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "5px 8px",
  cursor: "pointer",
};

const dateStyle: React.CSSProperties = { ...selectStyle, cursor: "text" };

const customBtnStyle = (active: boolean): React.CSSProperties => ({
  cursor: "pointer",
  borderRadius: 6,
  padding: "5px 10px",
  border: `1px solid ${active ? "#5b76b8" : "#3a4254"}`,
  background: active ? "#22325a" : "#1a2233",
  color: active ? "#cdd9ff" : "#9bb4ff",
});

export const TimeframeSelect = () => {
  const { setTf } = useTimeframe();
  const [mode, setMode] = useState<"preset" | "custom">("preset");
  const [presetLabel, setPresetLabel] = useState(DEFAULT_TIMEFRAME.label);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const applyCustom = (f: string, t: string) => {
    if (f && t && f <= t) setTf(customTimeframe(f, t));
  };

  const selectPreset = (label: string) => {
    setMode("preset");
    setPresetLabel(label);
    const p = PRESETS.find((x) => x.label === label);
    if (p) setTf(p);
  };

  const toggleCustom = () => {
    if (mode === "custom") {
      selectPreset(presetLabel); // back to the chosen preset
    } else {
      setMode("custom");
      applyCustom(fromDate, toDate);
    }
  };

  const invalid = mode === "custom" && fromDate && toDate && fromDate > toDate;

  return (
    <div
      style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
      data-testid="timeframe-select"
    >
      <span style={{ color: "#8a96ab", fontSize: 13 }}>Timeframe</span>
      <select
        value={presetLabel}
        onChange={(e) => selectPreset(e.target.value)}
        disabled={mode === "custom"}
        style={{ ...selectStyle, opacity: mode === "custom" ? 0.5 : 1 }}
      >
        {PRESETS.map((t) => (
          <option key={t.label} value={t.label}>
            {t.label}
          </option>
        ))}
      </select>

      <button type="button" onClick={toggleCustom} style={customBtnStyle(mode === "custom")}>
        {mode === "custom" ? "✕ Custom range" : "📅 Custom range"}
      </button>

      {mode === "custom" && (
        <>
          <input
            type="datetime-local"
            value={fromDate}
            max={toDate || undefined}
            onChange={(e) => {
              setFromDate(e.target.value);
              applyCustom(e.target.value, toDate);
            }}
            style={dateStyle}
          />
          <span style={{ color: "#8a96ab" }}>→</span>
          <input
            type="datetime-local"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => {
              setToDate(e.target.value);
              applyCustom(fromDate, e.target.value);
            }}
            style={dateStyle}
          />
          <span style={{ color: "#8a96ab", fontSize: 11 }}>UTC</span>
          {invalid && <span style={{ color: "#c4314b" }}>from must be ≤ to</span>}
        </>
      )}
    </div>
  );
};
