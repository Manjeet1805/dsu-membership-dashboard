import "server-only";
import { getSupabase } from "./supabase";
import type { BillingStore, PaymentWithBillingInfo } from "./billing-store";

/** Echte Datenbank-Anbindung der Zahlungslogik */
export const supabaseBillingStore: BillingStore = {
  async findDueMembers(today) {
    const { data, error } = await getSupabase()
      .from("members")
      .select("id, next_due_date, amount, currency, installments_paid, installments_total")
      .eq("status", "active")
      .lte("next_due_date", today);
    if (error) throw new Error(`Loading due members: ${error.message}`);
    return (data ?? []).map((m) => ({ ...m, amount: m.amount === null ? null : Number(m.amount) }));
  },

  async insertPendingPayments(rows) {
    if (rows.length === 0) return;
    const { error } = await getSupabase()
      .from("payments")
      .upsert(rows, { onConflict: "member_id,due_date", ignoreDuplicates: true });
    if (error) throw new Error(`Creating payments: ${error.message}`);
  },

  async setMembersStatus(ids, status, updatedAt) {
    if (ids.length === 0) return;
    const { error } = await getSupabase()
      .from("members")
      .update({ status, updated_at: updatedAt })
      .in("id", ids);
    if (error) throw new Error(`Setting status: ${error.message}`);
  },

  async getPayment(id) {
    const { data, error } = await getSupabase()
      .from("payments")
      .select(
        "id, due_date, status, member:members(id, billing_interval, billing_day, installments_paid, installments_total)",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as unknown as PaymentWithBillingInfo) ?? null;
  },

  async getMember(id) {
    const { data, error } = await getSupabase()
      .from("members")
      .select("id, status")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? null;
  },

  async updatePayment(id, patch) {
    const { error } = await getSupabase().from("payments").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
  },

  async updateMember(id, patch) {
    const { error } = await getSupabase().from("members").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
  },

  async insertPaidPayment(row) {
    const { error } = await getSupabase().from("payments").insert(row);
    if (error) throw new Error(`Recording payment: ${error.message}`);
  },

  async insertMember(row) {
    const { data, error } = await getSupabase()
      .from("members")
      .insert(row)
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Insert failed.");
    return { id: data.id as string };
  },
};
