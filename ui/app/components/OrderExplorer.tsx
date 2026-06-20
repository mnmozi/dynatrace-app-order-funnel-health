import React, { useMemo, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Paragraph } from "@dynatrace/strato-components/typography";
import { TextInput } from "@dynatrace/strato-components-preview/forms";
import { OrderTable } from "./OrderTable";
import { OrderDetail } from "./OrderDetail";
import { matchesOrderFilter, type OrderRecord } from "../utils/orders";

// Table on the left, live detail panel on the right. Selection + text filter
// are internal, so every tab gets the same interactive explorer for free.
export const OrderExplorer = ({ orders }: { orders: OrderRecord[] }) => {
  const [selected, setSelected] = useState<OrderRecord | null>(null);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? orders.filter((o) => matchesOrderFilter(o, needle)) : orders;
  }, [orders, query]);

  const handleChange = (v: unknown) => {
    if (typeof v === "string") setQuery(v);
    else if (v && typeof v === "object" && "target" in v) {
      setQuery((v as { target: { value: string } }).target.value);
    }
  };

  return (
    <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Flex flexDirection="column" gap={8}>
          <TextInput
            placeholder="Filter by order id, status, payment, route…"
            value={query}
            onChange={handleChange}
          />
          <OrderTable orders={filtered} onSelect={setSelected} />
        </Flex>
      </div>
      <div style={{ flex: "0 0 440px", position: "sticky", top: 16 }}>
        {selected ? (
          <OrderDetail key={selected.traceId} order={selected} />
        ) : (
          <div style={{ border: "1px dashed #3a4254", borderRadius: 8, padding: 16 }}>
            <Paragraph>Select an order to inspect its lifecycle.</Paragraph>
          </div>
        )}
      </div>
    </div>
  );
};
