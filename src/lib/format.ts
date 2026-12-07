/** Währung für Beträge – über NEXT_PUBLIC_CURRENCY änderbar (z. B. EUR). */
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || "USD";

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "–";
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}
