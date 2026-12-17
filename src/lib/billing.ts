import type { BillingStore, NewMemberRow } from "./billing-store";
import { dayOfMonth, nextDueDate, todayISO } from "./dates";
import {
  MEMBERSHIPS,
  PROGRAMS,
  programTotal,
  type MembershipId,
  type ProgramId,
} from "./programs";

/**
 * Zahlungslogik des Dashboards. Bewusst ohne direkte Datenbank-Abhängigkeit:
 * Store und "heute" werden übergeben – so ist alles per Unit-Test prüfbar.
 */
export interface BillingContext {
  store: BillingStore;
  /** Heutiges Datum (YYYY-MM-DD). Standard: heute in APP_TIMEZONE */
  today?: string;
  /** Zeitstempel für resolved_at/updated_at. Standard: jetzt */
  now?: () => string;
}

function ctxToday(ctx: BillingContext) {
  return ctx.today ?? todayISO();
}

function ctxNow(ctx: BillingContext) {
  return ctx.now ? ctx.now() : new Date().toISOString();
}

/** Ratenzahlung laut Programm oder alles direkt auf einmal bezahlt */
export type PaymentOption = "installments" | "full";

export interface NewMemberInput {
  name: string;
  email: string;
  phone: string | null;
  budget: string | null;
  notes: string | null;
  program: ProgramId;
  start_date: string;
  /** Standard: "installments" */
  payment_option?: PaymentOption;
}

/**
 * Baut ein neues Mitglied aus Programm + Startdatum.
 * - Raten: Plan kommt fest aus dem Programm; die 1. Rate ist 1 Monat nach Start fällig.
 * - Komplett bezahlt: 1 "Rate" über den Gesamtpreis, direkt abgeschlossen.
 */
export function buildNewMember(input: NewMemberInput): NewMemberRow {
  const { payment_option = "installments", ...fields } = input;
  const plan = PROGRAMS[fields.program];
  if (!plan) throw new Error(`Unknown program: ${fields.program}`);
  const billingDay = dayOfMonth(fields.start_date);

  if (payment_option === "full") {
    return {
      ...fields,
      amount: programTotal(plan),
      currency: plan.currency,
      installments_total: 1,
      installments_paid: 1,
      billing_interval: "monthly",
      billing_day: billingDay,
      next_due_date: fields.start_date,
      status: "completed",
    };
  }

  return {
    ...fields,
    amount: plan.installmentAmount,
    currency: plan.currency,
    installments_total: plan.installments,
    installments_paid: 0,
    billing_interval: "monthly",
    billing_day: billingDay,
    next_due_date: nextDueDate(fields.start_date, "monthly", billingDay),
    status: "active",
  };
}

export async function createMember(
  ctx: BillingContext,
  input: NewMemberInput,
): Promise<{ id: string }> {
  const row = buildNewMember(input);
  const created = await ctx.store.insertMember(row);

  if (input.payment_option === "full") {
    // Komplettzahlung direkt in der Historie festhalten – keine Notifications nötig
    await ctx.store.insertPaidPayment({
      member_id: created.id,
      due_date: row.start_date,
      amount: row.amount,
      currency: row.currency,
      installment_no: 1,
      status: "paid",
      resolved_at: ctxNow(ctx),
    });
    return created;
  }

  // Liegt das Startdatum weit zurück, kann die 1. Rate schon fällig sein
  await checkDuePayments(ctx);
  return created;
}

/**
 * Kern des Cron-Jobs: Alle aktiven Mitglieder, deren Fälligkeitsdatum
 * heute oder früher ist, bekommen eine offene Zahlung (= Notification unter
 * "Fällige Zahlungen") und den Status "due".
 */
export async function checkDuePayments(ctx: BillingContext): Promise<{ created: number }> {
  const members = await ctx.store.findDueMembers(ctxToday(ctx));
  if (members.length === 0) return { created: 0 };

  await ctx.store.insertPendingPayments(
    members.map((m) => ({
      member_id: m.id,
      due_date: m.next_due_date,
      amount: m.amount,
      currency: m.currency,
      installment_no:
        m.installments_total === null
          ? m.installments_paid + 1
          : Math.min(m.installments_paid + 1, m.installments_total),
      status: "pending" as const,
    })),
  );

  await ctx.store.setMembersStatus(
    members.map((m) => m.id),
    "due",
    ctxNow(ctx),
  );

  return { created: members.length };
}

/**
 * Rate als bezahlt markieren: Zähler +1. Ist es die letzte Rate, ist das
 * Mitglied "completed" – sonst springt die nächste Fälligkeit +1 Monat.
 */
export async function markPaymentPaid(ctx: BillingContext, paymentId: string): Promise<void> {
  const payment = await ctx.store.getPayment(paymentId);
  if (!payment) throw new Error("Payment not found.");
  if (payment.status === "paid") return;
  if (!payment.member) throw new Error("Member for this payment is missing.");

  const now = ctxNow(ctx);
  await ctx.store.updatePayment(paymentId, { status: "paid", resolved_at: now });

  const m = payment.member;
  const paidCount = m.installments_paid + 1;
  // Laufende Membership (installments_total = null) endet nie von selbst
  if (m.installments_total !== null && paidCount >= m.installments_total) {
    await ctx.store.updateMember(m.id, {
      status: "completed",
      installments_paid: paidCount,
      updated_at: now,
    });
    return;
  }

  const next = nextDueDate(payment.due_date, m.billing_interval, m.billing_day);
  await ctx.store.updateMember(m.id, {
    status: "active",
    installments_paid: paidCount,
    next_due_date: next,
    updated_at: now,
  });

  // Sehr spät bestätigt und nächste Rate schon erreicht → sofort wieder fällig
  if (next <= ctxToday(ctx)) await checkDuePayments(ctx);
}

/** Rate als nicht bezahlt markieren → Mitglied landet unter "Nicht bezahlt". */
export async function markPaymentUnpaid(ctx: BillingContext, paymentId: string): Promise<void> {
  const payment = await ctx.store.getPayment(paymentId);
  if (!payment) throw new Error("Payment not found.");
  if (!payment.member) throw new Error("Member for this payment is missing.");
  if (payment.status === "paid") throw new Error("Payment is already marked as paid.");

  const now = ctxNow(ctx);
  await ctx.store.updatePayment(paymentId, { status: "unpaid", resolved_at: now });
  await ctx.store.updateMember(payment.member.id, { status: "unpaid", updated_at: now });
}

export interface RenewalInput {
  membership: MembershipId;
  /** Startdatum der Verlängerung */
  start_date: string;
  /** Erste Zahlung wurde beim Verlängern schon bezahlt (Standard: ja) */
  first_paid?: boolean;
}

/**
 * Renewal: Ein Mitglied, dessen Coaching abgeschlossen (oder gekündigt) ist,
 * läuft als Membership weiter – monatlich oder alle 6 Monate, ohne festes Ende.
 * Die bisherige Zahlungshistorie bleibt erhalten (zählt zum Kundenwert).
 */
export async function renewMember(
  ctx: BillingContext,
  memberId: string,
  input: RenewalInput,
): Promise<void> {
  const member = await ctx.store.getMember(memberId);
  if (!member) throw new Error("Member not found.");
  if (member.status !== "completed" && member.status !== "cancelled") {
    throw new Error("Only completed or cancelled members can be renewed.");
  }
  const plan = MEMBERSHIPS[input.membership];
  if (!plan) throw new Error(`Unknown membership: ${input.membership}`);

  const firstPaid = input.first_paid ?? true;
  const billingDay = dayOfMonth(input.start_date);
  const now = ctxNow(ctx);

  await ctx.store.updateMember(memberId, {
    membership: plan.id,
    renewed_at: input.start_date,
    amount: plan.amount,
    currency: plan.currency,
    billing_interval: plan.interval,
    billing_day: billingDay,
    installments_total: null,
    installments_paid: firstPaid ? 1 : 0,
    next_due_date: firstPaid
      ? nextDueDate(input.start_date, plan.interval, billingDay)
      : input.start_date,
    status: "active",
    updated_at: now,
  });

  if (firstPaid) {
    await ctx.store.insertPaidPayment({
      member_id: memberId,
      due_date: input.start_date,
      amount: plan.amount,
      currency: plan.currency,
      installment_no: 1,
      status: "paid",
      resolved_at: now,
    });
  }

  await checkDuePayments(ctx);
}
