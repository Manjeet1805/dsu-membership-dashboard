import {
  addMonths,
  differenceInCalendarDays,
  format,
  getDaysInMonth,
  parseISO,
  setDate,
} from "date-fns";
import { INTERVAL_MONTHS, type BillingInterval } from "./types";
import type { Dictionary, Locale } from "./i18n/dictionaries";

/** Zeitzone, in der "heute" berechnet wird (Fälligkeiten). */
export const APP_TIMEZONE = process.env.APP_TIMEZONE || "Europe/Berlin";

/** Heutiges Datum als YYYY-MM-DD in der App-Zeitzone. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function addDaysISO(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function dayOfMonth(iso: string): number {
  return parseISO(iso).getDate();
}

/**
 * Nächstes Fälligkeitsdatum nach `fromISO`.
 * Hält den Abrechnungstag stabil (z. B. 31. → 28.02. → 31.03.),
 * damit sich das Datum über die Monate nicht verschiebt.
 */
export function nextDueDate(
  fromISO: string,
  interval: BillingInterval,
  billingDay: number,
): string {
  const shifted = addMonths(parseISO(fromISO), INTERVAL_MONTHS[interval]);
  const day = Math.min(billingDay, getDaysInMonth(shifted));
  return toISODate(setDate(shifted, day));
}

export function formatDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "–";
  return format(parseISO(iso), locale === "de" ? "dd.MM.yyyy" : "MMM d, yyyy");
}

export function formatDateTime(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "–";
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-US", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: locale === "de" ? "2-digit" : "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function daysBetween(fromISO: string, toISO: string): number {
  return differenceInCalendarDays(parseISO(toISO), parseISO(fromISO));
}

/** "today", "in 5 days", "3 days ago" – in der gewählten Sprache */
export function relativeDays(
  targetISO: string,
  todayIso: string,
  t: Dictionary,
): string {
  const n = daysBetween(todayIso, targetISO);
  if (n === 0) return t.relative.today;
  if (n === 1) return t.relative.tomorrow;
  if (n === -1) return t.relative.yesterday;
  if (n > 1) return t.relative.inDays(n);
  return t.relative.daysAgo(-n);
}
