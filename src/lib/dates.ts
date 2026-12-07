import {
  addMonths,
  differenceInCalendarDays,
  format,
  getDaysInMonth,
  parseISO,
  setDate,
} from "date-fns";
import { INTERVAL_MONTHS, type BillingInterval } from "./types";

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

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "–";
  return format(parseISO(iso), "dd.MM.yyyy");
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "–";
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function daysBetween(fromISO: string, toISO: string): number {
  return differenceInCalendarDays(parseISO(toISO), parseISO(fromISO));
}

/** "heute", "morgen", "in 5 Tagen", "seit 3 Tagen" */
export function relativeDays(targetISO: string, todayIso: string): string {
  const n = daysBetween(todayIso, targetISO);
  if (n === 0) return "heute";
  if (n === 1) return "morgen";
  if (n === -1) return "seit gestern";
  if (n > 1) return `in ${n} Tagen`;
  return `seit ${-n} Tagen`;
}
