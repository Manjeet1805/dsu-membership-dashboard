import "server-only";
import { getSupabase } from "./supabase";
import { addDaysISO, todayISO } from "./dates";
import { INTERVAL_MONTHS, type Member, type PaymentWithMember } from "./types";
import { sumPaidByMember } from "./value";

/** Beträge je Währung, z. B. { USD: 1000, EUR: 1700 } */
export type MoneyByCurrency = Record<string, number>;

function addMoney(acc: MoneyByCurrency, currency: string, amount: number | null) {
  if (!amount) return;
  acc[currency] = (acc[currency] ?? 0) + amount;
}

const PAYMENT_SELECT =
  "id, member_id, due_date, amount, currency, installment_no, status, resolved_at, created_at, member:members(id, name, email, phone, program, membership, installments_total, status)";

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizeMember(row: Member, totalPaid = 0): Member {
  return { ...row, amount: toNumber(row.amount), total_paid: totalPaid };
}

function normalizePayment(row: PaymentWithMember): PaymentWithMember {
  return { ...row, amount: toNumber(row.amount) };
}

/** Alle Mitglieder inkl. Kundenwert (Summe aller bezahlten Zahlungen) */
export async function getMembers(): Promise<Member[]> {
  const sb = getSupabase();
  const [membersRes, paidRes] = await Promise.all([
    sb.from("members").select("*").order("next_due_date", { ascending: true }),
    sb.from("payments").select("member_id, amount").eq("status", "paid"),
  ]);
  if (membersRes.error) throw new Error(`Loading members: ${membersRes.error.message}`);
  if (paidRes.error) throw new Error(`Loading paid totals: ${paidRes.error.message}`);
  const totals = sumPaidByMember(paidRes.data ?? []);
  return (membersRes.data as Member[]).map((m) => normalizeMember(m, totals.get(m.id) ?? 0));
}

export async function getPendingPayments(): Promise<PaymentWithMember[]> {
  const { data, error } = await getSupabase()
    .from("payments")
    .select(PAYMENT_SELECT)
    .eq("status", "pending")
    .order("due_date", { ascending: true });
  if (error) throw new Error(`Loading due payments: ${error.message}`);
  return (data as unknown as PaymentWithMember[]).map(normalizePayment);
}

/** Nicht bezahlte Zahlungen von Mitgliedern, die aktuell "Nicht bezahlt" sind. */
export async function getUnpaidPayments(): Promise<PaymentWithMember[]> {
  const { data, error } = await getSupabase()
    .from("payments")
    .select(PAYMENT_SELECT)
    .eq("status", "unpaid")
    .order("due_date", { ascending: true });
  if (error) throw new Error(`Loading unpaid payments: ${error.message}`);
  return (data as unknown as PaymentWithMember[])
    .map(normalizePayment)
    .filter((p) => p.member?.status === "unpaid");
}

export async function getPaymentHistory(limit = 200): Promise<PaymentWithMember[]> {
  const { data, error } = await getSupabase()
    .from("payments")
    .select(PAYMENT_SELECT)
    .neq("status", "pending")
    .order("resolved_at", { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw new Error(`Loading history: ${error.message}`);
  return (data as unknown as PaymentWithMember[]).map(normalizePayment);
}

export async function getNavCounts(): Promise<{ due: number; unpaid: number }> {
  const sb = getSupabase();
  const [due, unpaid] = await Promise.all([
    sb.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    sb.from("members").select("id", { count: "exact", head: true }).eq("status", "unpaid"),
  ]);
  return { due: due.count ?? 0, unpaid: unpaid.count ?? 0 };
}

export interface Overview {
  today: string;
  activeCount: number;
  dueCount: number;
  unpaidCount: number;
  monthlyRevenue: MoneyByCurrency;
  paidThisMonth: MoneyByCurrency;
  outstanding: MoneyByCurrency;
  completedCount: number;
  upcoming: Member[];
  topCustomers: Member[];
  pending: PaymentWithMember[];
  unpaid: PaymentWithMember[];
}

export async function getOverview(): Promise<Overview> {
  const sb = getSupabase();
  const today = todayISO();
  const monthStart = `${today.slice(0, 7)}-01`;

  const [members, pending, unpaid, paidRes] = await Promise.all([
    getMembers(),
    getPendingPayments(),
    getUnpaidPayments(),
    sb
      .from("payments")
      .select("amount, currency")
      .eq("status", "paid")
      .gte("resolved_at", `${monthStart}T00:00:00Z`),
  ]);

  const running = members.filter((m) => m.status === "active" || m.status === "due");
  // Alle Raten sind monatlich → laufende Mitglieder zahlen je 1 Rate pro Monat
  const monthlyRevenue: MoneyByCurrency = {};
  const outstanding: MoneyByCurrency = {};
  for (const m of members) {
    // Auf den Monat umgerechnet (6-Monats-Membership zählt mit 1/6)
    if ((m.status === "active" || m.status === "due") && m.amount) {
      addMoney(monthlyRevenue, m.currency, m.amount / INTERVAL_MONTHS[m.billing_interval]);
    }
    if (m.status !== "cancelled" && m.status !== "completed" && m.amount) {
      if (m.installments_total !== null) {
        addMoney(outstanding, m.currency, m.amount * (m.installments_total - m.installments_paid));
      }
    }
  }
  for (const c of Object.keys(monthlyRevenue)) monthlyRevenue[c] = Math.round(monthlyRevenue[c]);
  const paidThisMonth: MoneyByCurrency = {};
  for (const p of paidRes.data ?? []) addMoney(paidThisMonth, p.currency, toNumber(p.amount));

  const in14 = addDaysISO(today, 14);
  const upcoming = members
    .filter((m) => m.status === "active" && m.next_due_date > today && m.next_due_date <= in14)
    .slice(0, 8);

  return {
    today,
    activeCount: running.length,
    dueCount: pending.length,
    unpaidCount: members.filter((m) => m.status === "unpaid").length,
    monthlyRevenue,
    paidThisMonth,
    outstanding,
    completedCount: members.filter((m) => m.status === "completed").length,
    upcoming,
    topCustomers: [...members]
      .filter((m) => m.total_paid > 0)
      .sort((a, b) => b.total_paid - a.total_paid)
      .slice(0, 5),
    pending: pending.slice(0, 6),
    unpaid: unpaid.slice(0, 6),
  };
}
