import React from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Paragraph, Text } from "@dynatrace/strato-components/typography";
import { useDqlQuery } from "../hooks/useDqlQuery";
import { QueryState } from "./QueryState";
import { orderItemsQuery } from "../queries/orders";

interface ItemRow {
  timestamp: string;
  event: string | null;
  sku: string | null;
  orderId: number | string | null;
}

// Resolves the order's item via the request_id join into order-service logs.
// Only 422 (validation-failure) orders log the body, so successful orders show
// an explicit "not logged" message rather than a blank.
export const OrderItems = ({ requestId }: { requestId: string }) => {
  const { records, error, isLoading } = useDqlQuery<ItemRow>(orderItemsQuery(requestId));
  const sku = records.map((r) => r.sku).find((s) => s != null) ?? null;

  return (
    <div style={{ border: "1px solid #3a4254", borderRadius: 8, padding: 12 }}>
      <QueryState
        isLoading={isLoading}
        error={error}
        records={records}
        emptyMessage="No order-service record found for this order."
      >
        <Flex flexDirection="column" gap={4}>
          {sku ? (
            <Text style={{ color: "#e0b341" }}>
              Attempted SKU: {sku} — item/quantity were missing (422 rejected)
            </Text>
          ) : (
            <Paragraph>
              No item captured: the order body isn&apos;t logged for successful orders
              (only the SKU on 422 validation failures is).
            </Paragraph>
          )}
        </Flex>
      </QueryState>
    </div>
  );
};
