import { useUserAppState, useSetUserAppState } from "@dynatrace-sdk/react-hooks";

const PREFS_KEY = "order-xray-prefs";

export interface Prefs {
  onboarded?: boolean;
  operator?: string;
  slaPct?: number;
  slaWindowMin?: number;
  dduPerGb?: number;
}

// Per-user preferences persisted via the app-state service. Degrades gracefully
// (empty prefs) if the state scope isn't granted or the read fails.
export function usePreferences(): {
  prefs: Prefs;
  setPref: (patch: Partial<Prefs>) => void;
  loaded: boolean;
} {
  const { data, error } = useUserAppState({ key: PREFS_KEY });
  const setter = useSetUserAppState();

  const loaded = data !== undefined || error !== undefined;

  let prefs: Prefs = {};
  const raw = (data as { value?: unknown } | undefined)?.value;
  if (typeof raw === "string") {
    try {
      prefs = JSON.parse(raw) as Prefs;
    } catch {
      prefs = {};
    }
  }

  const setPref = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    void setter.execute({ key: PREFS_KEY, body: { value: JSON.stringify(next) } });
  };

  return { prefs, setPref, loaded };
}
