import React, { useEffect, useMemo } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph } from "@dynatrace/strato-components/typography";
import { useDqlQuery, type QueryCost } from "../hooks/useDqlQuery";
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
// Reports its Grail scan cost up via onCost.
export const CartItems = ({
  cartId,
  around,
  onCost,
}: {
  cartId: string;
  around: string;
  onCost?: (cost: QueryCost) => void;
}) => {
  const { records, error, isLoading, cost } = useDqlQuery<{ itemsJson: string }>(
    cartItemsQuery(cartId, around),
  );

  useEffect(() => {
    onCost?.({ scannedBytes: cost.scannedBytes, scannedRecords: cost.scannedRecords });
  }, [cost.scannedBytes, cost.scannedRecords, onCost]);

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
