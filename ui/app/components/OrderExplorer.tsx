import React, { useEffect, useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Paragraph } from "@dynatrace/strato-components/typography";
import { TextInput } from "@dynatrace/strato-components-preview/forms";
import { OrderTable } from "./OrderTable";
import { OrderHeatmap } from "./OrderHeatmap";
import { OrderDetail } from "./OrderDetail";
import { OrderKpis } from "./OrderKpis";
import { ordersToCsv } from "../utils/csv";
import { markInvestigated, matchesOrderFilter, type OrderRecord } from "../utils/orders";

const exportButtonStyle: React.CSSProperties = {
  cursor: "pointer",
  background: "#1a2233",
  color: "#9bb4ff",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "6px 12px",
  whiteSpace: "nowrap",
};

const PAGE_SIZES = [25, 50, 100, 200];

const pagerControl: React.CSSProperties = {
  background: "#1a2233",
  color: "#cdd7ea",
  border: "1px solid #3a4254",
  borderRadius: 6,
  padding: "3px 8px",
  cursor: "pointer",
};

// Heatmap + filterable, exportable table on the left; live detail panel on the
// right. Selection + text filter are internal, so every tab reuses it.
export const OrderExplorer = ({
  orders,
  showKpis = true,
}: {
  orders: OrderRecord[];
  showKpis?: boolean;
}) => {
  const [selected, setSelected] = useState<OrderRecord | null>(null);
  const [query, setQuery] = useState("");
  // Orders just marked this session — overlays the Grail read-back so the table
  // and heatmap highlight instantly, before the ingested event is queryable.
  const [justInvestigated, setJustInvestigated] = useState<Set<number>>(new Set());

  const effective = useMemo(
    () => markInvestigated(orders, justInvestigated),
    [orders, justInvestigated],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? effective.filter((o) => matchesOrderFilter(o, needle)) : effective;
  }, [effective, query]);

  // Pagination owned here so the "showing X of Y" reflects rows-per-page changes.
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [query, pageSize, orders]);

  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const start = safePage * pageSize;
  const end = Math.min(start + pageSize, total);
  const pageRows = useMemo(() => filtered.slice(start, end), [filtered, start, end]);

  const handleChange = (v: unknown) => {
    if (typeof v === "string") setQuery(v);
    else if (v && typeof v === "object" && "target" in v) {
      setQuery((v as { target: { value: string } }).target.value);
    }
  };

  const downloadCsv = () => {
    const blob = new Blob([ordersToCsv(filtered)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "orders.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Flex flexDirection="column" gap={8}>
          {showKpis && <OrderKpis orders={filtered} />}
          <OrderHeatmap orders={filtered} onSelect={setSelected} />
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div style={{ flex: 1 }}>
              <TextInput
                placeholder="Filter by order id, status, payment, route…"
                value={query}
                onChange={handleChange}
              />
            </div>
            <button type="button" onClick={downloadCsv} style={exportButtonStyle}>
              Export CSV
            </button>
          </div>
          <div
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}
          >
            <span style={{ color: "#8a96ab", fontSize: 12 }}>
              Showing {total === 0 ? 0 : start + 1}–{end} of {total} orders
              {total !== orders.length ? ` (filtered from ${orders.length})` : ""}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ color: "#8a96ab", fontSize: 12 }}>Rows</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                style={pagerControl}
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={safePage <= 0}
                style={{ ...pagerControl, opacity: safePage <= 0 ? 0.4 : 1 }}
              >
                ‹ Prev
              </button>
              <span style={{ color: "#8a96ab", fontSize: 12 }}>
                Page {safePage + 1} / {pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                disabled={safePage >= pageCount - 1}
                style={{ ...pagerControl, opacity: safePage >= pageCount - 1 ? 0.4 : 1 }}
              >
                Next ›
              </button>
            </div>
          </div>
          <OrderTable orders={pageRows} onSelect={setSelected} />
        </Flex>
      </div>
      <div style={{ flex: "0 0 440px", position: "sticky", top: 16 }}>
        {selected ? (
          <OrderDetail
            key={selected.traceId}
            order={selected}
            onInvestigated={(id) =>
              setJustInvestigated((prev) => {
                const next = new Set(prev);
                next.add(id);
                return next;
              })
            }
          />
        ) : (
          <div style={{ border: "1px dashed #3a4254", borderRadius: 8, padding: 16 }}>
            <Paragraph>Select an order (cell or row) to inspect its lifecycle.</Paragraph>
          </div>
        )}
      </div>
    </div>
  );
};
