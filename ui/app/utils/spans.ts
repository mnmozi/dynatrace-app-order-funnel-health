// Pure layout for the span Gantt: turn raw spans into positioned rows.

export interface RawSpan {
  start_time: string;
  durMs: number | string;
  name: string;
  svc: string | null;
  kind: string | null;
  parent: string | null; // span.parent_id
  sid: string; // span.id
  failed: boolean | string | null;
}

export interface GanttRow {
  sid: string;
  name: string;
  svc: string;
  kind: string;
  depth: number;
  offsetMs: number; // start offset from the earliest span
  durMs: number;
  failed: boolean;
}

export interface Gantt {
  rows: GanttRow[];
  totalMs: number;
}

interface Parsed {
  sid: string;
  name: string;
  svc: string;
  kind: string;
  parent: string | null;
  startMs: number;
  durMs: number;
  failed: boolean;
}

// Lays spans out relative to the earliest start; depth = number of ancestors
// present in the set (cycle-safe). Rows sorted by start, then depth.
export function buildGantt(spans: RawSpan[]): Gantt {
  if (spans.length === 0) return { rows: [], totalMs: 0 };

  const parsed: Parsed[] = spans.map((s) => ({
    sid: String(s.sid),
    name: String(s.name),
    svc: s.svc ?? "—",
    kind: s.kind ?? "",
    parent: s.parent ? String(s.parent) : null,
    startMs: Date.parse(String(s.start_time)),
    durMs: Number(s.durMs) || 0,
    failed: s.failed === true || s.failed === "true",
  }));

  const minStart = Math.min(...parsed.map((p) => p.startMs));
  const maxEnd = Math.max(...parsed.map((p) => p.startMs + p.durMs));
  const totalMs = Math.max(1, maxEnd - minStart);

  const byId = new Map<string, Parsed>(parsed.map((p) => [p.sid, p]));
  const depthOf = (p: Parsed): number => {
    let d = 0;
    let cur = p.parent;
    const seen = new Set<string>();
    while (cur && byId.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      d += 1;
      cur = byId.get(cur)!.parent;
    }
    return d;
  };

  const rows: GanttRow[] = parsed
    .map((p) => ({
      sid: p.sid,
      name: p.name,
      svc: p.svc,
      kind: p.kind,
      depth: depthOf(p),
      offsetMs: p.startMs - minStart,
      durMs: p.durMs,
      failed: p.failed,
    }))
    .sort((a, b) => a.offsetMs - b.offsetMs || a.depth - b.depth);

  return { rows, totalMs };
}
