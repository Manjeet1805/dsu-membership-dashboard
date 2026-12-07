import "server-only";
import { getSupabase } from "./supabase";
import { nextDueDate, todayISO } from "./dates";
import type { BillingInterval } from "./types";

/**
 * Kern des Cron-Jobs: Alle aktiven Mitglieder, deren Fälligkeitsdatum
 * heute oder früher ist, bekommen eine offene Zahlung und landen
 * unter "Fällige Zahlungen".
 */
export async function checkDuePayments(): Promise<{ created: number }> {
  const sb = getSupabase();
  const today = todayISO();

  const { data: members, error } = await sb
    .from("members")
    .select("id, next_due_date, amount")
    .eq("status", "active")
    .lte("next_due_date", today);

  if (error) throw new Error(`Fällige Mitglieder laden: ${error.message}`);
  if (!members || members.length === 0) return { created: 0 };

  const rows = members.map((m) => ({
    member_id: m.id,
    due_date: m.next_due_date,
    amount: m.amount,
    status: "pending" as const,
  }));

  const { error: insertError } = await sb
    .from("payments")
    .upsert(rows, { onConflict: "member_id,due_date", ignoreDuplicates: true });
  if (insertError) throw new Error(`Zahlungen anlegen: ${insertError.message}`);

  const { error: updateError } = await sb
    .from("members")
    .update({ status: "due", updated_at: new Date().toISOString() })
    .in(
      "id",
      members.map((m) => m.id),
    );
  if (updateError) throw new Error(`Status setzen: ${updateError.message}`);

  return { created: members.length };
}

type PaymentRow = {
  id: string;
  due_date: string;
  status: string;
  member: {
    id: string;
    billing_interval: BillingInterval;
    billing_day: number;
  } | null;
};

async function loadPayment(paymentId: string): Promise<PaymentRow> {
  const { data, error } = await getSupabase()
    .from("payments")
    .select("id, due_date, status, member:members(id, billing_interval, billing_day)")
    .eq("id", paymentId)
    .single();
  if (error || !data) throw new Error("Zahlung nicht gefunden.");
  return data as unknown as PaymentRow;
}

/**
 * Zahlung als bezahlt markieren: Mitglied wird wieder aktiv und das
 * nächste Fälligkeitsdatum springt +1 bzw. +6 Monate weiter.
 */
export async function markPaymentPaid(paymentId: string): Promise<void> {
  const sb = getSupabase();
  const payment = await loadPayment(paymentId);
  if (payment.status === "paid") return;
  if (!payment.member) throw new Error("Mitglied zur Zahlung fehlt.");

  const now = new Date().toISOString();
  const { error: payError } = await sb
    .from("payments")
    .update({ status: "paid", resolved_at: now })
    .eq("id", paymentId);
  if (payError) throw new Error(payError.message);

  const next = nextDueDate(
    payment.due_date,
    payment.member.billing_interval,
    payment.member.billing_day,
  );

  const { error: memberError } = await sb
    .from("members")
    .update({ status: "active", next_due_date: next, updated_at: now })
    .eq("id", payment.member.id);
  if (memberError) throw new Error(memberError.message);

  // Falls die Zahlung sehr spät bestätigt wurde und der nächste Termin
  // schon erreicht ist, sofort wieder als fällig markieren.
  if (next <= todayISO()) await checkDuePayments();
}

/** Zahlung als nicht bezahlt markieren → Mitglied landet in "Nicht bezahlt". */
export async function markPaymentUnpaid(paymentId: string): Promise<void> {
  const sb = getSupabase();
  const payment = await loadPayment(paymentId);
  if (!payment.member) throw new Error("Mitglied zur Zahlung fehlt.");

  const now = new Date().toISOString();
  const { error: payError } = await sb
    .from("payments")
    .update({ status: "unpaid", resolved_at: now })
    .eq("id", paymentId);
  if (payError) throw new Error(payError.message);

  const { error: memberError } = await sb
    .from("members")
    .update({ status: "unpaid", updated_at: now })
    .eq("id", payment.member.id);
  if (memberError) throw new Error(memberError.message);
}
