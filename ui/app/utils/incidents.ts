// Pure transforms for the Incidents view: resolve affected-service names and
// compute problem durations.

export type Severity = "error" | "slowdown" | "other";

// Raw record from activeProblemsQuery() (dotted keys come straight from DQL).
export interface ProblemRecord {
  display_id: string;
  "event.name": string;
  "event.category": string;
  affected_entity_ids: string[];
  "event.start": string;
}

export interface ServiceNameRow {
  id: string;
  name: string;
}

export interface EnrichedProblem {
  displayId: string;
  title: string;
  category: string;
  severity: Severity;
  services: string; // comma-joined service names (or raw ids if unresolved)
  durationMin: number;
}

export function severityFromCategory(category: string): Severity {
  if (category === "ERROR") return "error";
  if (category === "SLOWDOWN") return "slowdown";
  return "other";
}

export function buildServiceNameMap(rows: ServiceNameRow[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const r of rows) map[r.id] = r.name;
  return map;
}

export function buildProblems(
  problems: ProblemRecord[],
  nameMap: Record<string, string>,
  nowMs: number,
): EnrichedProblem[] {
  return problems.map((p) => {
    const ids = p.affected_entity_ids ?? [];
    const services = ids.length
      ? ids.map((id) => nameMap[id] ?? id).join(", ")
      : "—";
    const startMs = Date.parse(p["event.start"]);
    const durationMin = Number.isNaN(startMs)
      ? 0
      : Math.max(0, Math.round((nowMs - startMs) / 60000));
    return {
      displayId: p.display_id,
      title: p["event.name"],
      category: p["event.category"],
      severity: severityFromCategory(p["event.category"]),
      services,
      durationMin,
    };
  });
}

export function truncate(text: string, max = 140): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
