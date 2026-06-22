import React from "react";
import { orderKpis, type OrderRecord } from "../utils/orders";

// Styled with Tailwind utility classes; Strato components elsewhere untouched.
const Card = ({
  label,
  value,
  accentClass,
}: {
  label: string;
  value: string;
  accentClass?: string;
}) => (
  <div className="flex-1 min-w-[120px] rounded-lg border border-[#3a4254] px-3.5 py-2.5">
    <div className="text-xs text-[#8a96ab]">{label}</div>
    <div className={`text-[22px] font-semibold ${accentClass ?? ""}`}>{value}</div>
  </div>
);

export const OrderKpis = ({ orders }: { orders: OrderRecord[] }) => {
  const k = orderKpis(orders);
  return (
    <div className="flex flex-wrap gap-3" data-testid="order-kpis">
      <Card label="Orders" value={String(k.total)} />
      <Card
        label="Success rate"
        value={`${k.successRate.toFixed(1)}%`}
        accentClass={k.successRate >= 95 ? "text-[#2d7d46]" : "text-[#c4314b]"}
      />
      <Card
        label="Revenue"
        value={`$${k.revenue.toFixed(2)}`}
        accentClass="text-[#5edc8a]"
      />
      <Card
        label="Decline rate"
        value={`${k.declineRate.toFixed(1)}%`}
        accentClass={k.declineRate > 10 ? "text-[#c4314b]" : undefined}
      />
      <Card label="p95 latency" value={`${k.p95DurationMs} ms`} />
    </div>
  );
};
