import type {
  BillingStore,
  NewMemberRow,
  PaymentWithBillingInfo,
} from "@/lib/billing-store";
import type { PaymentStatus } from "@/lib/types";

export interface StoredMember extends Omit<NewMemberRow, "installments_total"> {
  id: string;
  installments_total: number | null;
  membership?: "monthly" | "semiannual" | null;
  renewed_at?: string | null;
  updated_at?: string;
}

export interface StoredPayment {
  id: string;
  member_id: string;
  due_date: string;
  amount: number | null;
  currency: string;
  installment_no: number;
  status: PaymentStatus;
  resolved_at: string | null;
}

/**
 * In-Memory-Ersatz für die Datenbank. Verhält sich wie die Supabase-Tabellen
 * inkl. unique(member_id, due_date) bei offenen Zahlungen.
 */
export class MemoryBillingStore implements BillingStore {
  members: StoredMember[] = [];
  payments: StoredPayment[] = [];
  private seq = 0;

  private id(prefix: string) {
    this.seq += 1;
    return `${prefix}-${this.seq}`;
  }

  member(id: string): StoredMember {
    const m = this.members.find((x) => x.id === id);
    if (!m) throw new Error(`member ${id} not found`);
    return m;
  }

  /** Was im Dashboard unter "Fällige Zahlungen" auftaucht */
  pendingPayments(memberId?: string): StoredPayment[] {
    return this.payments.filter(
      (p) => p.status === "pending" && (!memberId || p.member_id === memberId),
    );
  }

  paymentsOf(memberId: string): StoredPayment[] {
    return this.payments.filter((p) => p.member_id === memberId);
  }

  async findDueMembers(today: string) {
    return this.members
      .filter((m) => m.status === "active" && m.next_due_date <= today)
      .map((m) => ({
        id: m.id,
        next_due_date: m.next_due_date,
        amount: m.amount,
        currency: m.currency,
        installments_paid: m.installments_paid,
        installments_total: m.installments_total,
      }));
  }

  async insertPendingPayments(rows: Parameters<BillingStore["insertPendingPayments"]>[0]) {
    for (const r of rows) {
      const exists = this.payments.some(
        (p) => p.member_id === r.member_id && p.due_date === r.due_date,
      );
      if (exists) continue; // ignoreDuplicates
      this.payments.push({ id: this.id("pay"), resolved_at: null, ...r });
    }
  }

  async setMembersStatus(ids: string[], status: StoredMember["status"], updatedAt: string) {
    for (const id of ids) Object.assign(this.member(id), { status, updated_at: updatedAt });
  }

  async getPayment(id: string): Promise<PaymentWithBillingInfo | null> {
    const p = this.payments.find((x) => x.id === id);
    if (!p) return null;
    const m = this.members.find((x) => x.id === p.member_id);
    return {
      id: p.id,
      due_date: p.due_date,
      status: p.status,
      member: m
        ? {
            id: m.id,
            billing_interval: m.billing_interval,
            billing_day: m.billing_day,
            installments_paid: m.installments_paid,
            installments_total: m.installments_total,
          }
        : null,
    };
  }

  async getMember(id: string) {
    const m = this.members.find((x) => x.id === id);
    return m ? { id: m.id, status: m.status } : null;
  }

  async updatePayment(id: string, patch: { status: PaymentStatus; resolved_at: string }) {
    const p = this.payments.find((x) => x.id === id);
    if (!p) throw new Error(`payment ${id} not found`);
    Object.assign(p, patch);
  }

  async updateMember(id: string, patch: Partial<StoredMember>) {
    Object.assign(this.member(id), patch);
  }

  async insertPaidPayment(row: Parameters<BillingStore["insertPaidPayment"]>[0]) {
    this.payments.push({ id: this.id("pay"), ...row });
  }

  async insertMember(row: NewMemberRow) {
    const id = this.id("mem");
    this.members.push({ id, ...row });
    return { id };
  }
}
