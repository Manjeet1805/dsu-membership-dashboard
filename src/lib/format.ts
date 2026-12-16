import type { Locale } from "./i18n/dictionaries";

export function formatMoney(
  value: number | null | undefined,
  locale: Locale,
  currency: string,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "–";
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

/** Mehrere Währungen nebeneinander, z. B. "$1,000 · €1,700" */
export function formatMoneyMulti(
  values: Record<string, number>,
  locale: Locale,
): string {
  const parts = Object.entries(values)
    .filter(([, v]) => v > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, v]) => formatMoney(v, locale, currency));
  return parts.length > 0 ? parts.join(" · ") : formatMoney(0, locale, "USD");
}
