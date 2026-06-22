import React, { useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { cartItemsQuery } from "../queries/orders";

interface CartLine {
  id?: number;
  item?: string;
  quantity?: number;
  total?: number;
  status?: string;
}

// Resolves a cart's line items by joining the log order's cartId to the
// order.attempt bizevent's cart.items_json (a JSON-string array), parsed here.
export const CartItems = ({ cartId }: { cartId: string }) => {
  const { records, error, isLoading } = useDqlQuery<{ itemsJson: string }>(
    cartItemsQuery(cartId),
  );

  const lines = useMemo<CartLine[]>(() => {
    const raw = records[0]?.itemsJson;
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? (arr as CartLine[]) : [];
    } catch {
      return [];
    }
  }, [records]);

  return (
    <Flex flexDirection="column" gap={4} data-testid="cart-items">
      <Heading level={6}>Cart items ({lines.length})</Heading>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No line items captured for this cart."
      >
        <Flex flexDirection="column" gap={2}>
          {lines.map((l, i) => (
            <Paragraph key={l.id ?? i}>
              {l.item ?? "—"} ×{l.quantity ?? "?"}
              {typeof l.total === "number" ? ` · $${l.total.toFixed(2)}` : ""}
            </Paragraph>
          ))}
        </Flex>
      </QueryState>
    </Flex>
  );
};
