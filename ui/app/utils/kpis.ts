// Pure helpers for the Business KPIs view.

export function sumArray(values: Array<number | null | undefined>): number {
  return values.reduce<number>((acc, v) => acc + (v ?? 0), 0);
}

// Conversion over the whole window: total created / total attempted.
export function windowConversion(
  created: Array<number | null | undefined>,
  attempted: Array<number | null | undefined>,
): number {
  const c = sumArray(created);
  const a = sumArray(attempted);
  return a > 0 ? (c / a) * 100 : 0;
}
