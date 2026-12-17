import type { BillingInterval, MemberStatus, PaymentStatus } from "./types";
import type { MembershipId, ProgramId } from "./programs";

/**
 * Alles, was die Zahlungslogik an Datenbank braucht – als Interface,
 * damit die Logik in Unit-Tests mit einem In-Memory-Store laufen kann.
 * Die echte Implementierung (Supabase) steht in billing-store.supabase.ts.
 */

export interface DueMemberRow {
  id: string;
  next_due_date: string;
  amount: number | null;
  currency: string;
  installments_paid: number;
  /** null = laufende Membership ohne Ende */
  installments_total: number | null;
}

export interface PaymentWithBillingInfo {
  id: string;
  due_date: string;
  status: PaymentStatus;
  member: {
    id: string;
    billing_interval: BillingInterval;
    billing_day: number;
    installments_paid: number;
    installments_total: number | null;
  } | null;
}

export interface MemberBasics {
  id: string;
  status: MemberStatus;
}

export interface NewMemberRow {
  name: string;
  email: string;
  phone: string | null;
  budget: string | null;
  notes: string | null;
  program: ProgramId;
  start_date: string;
  amount: number;
  currency: string;
  installments_total: number;
  installments_paid: number;
  billing_interval: BillingInterval;
  billing_day: number;
  next_due_date: string;
  status: MemberStatus;
}

export interface NewPaymentRow {
  member_id: string;
  due_date: string;
  amount: number | null;
  currency: string;
  installment_no: number;
  status: "pending";
}

export interface NewPaidPaymentRow {
  member_id: string;
  due_date: string;
  amount: number | null;
  currency: string;
  installment_no: number;
  status: "paid";
  resolved_at: string;
}

export interface MemberPatch {
  status?: MemberStatus;
  installments_paid?: number;
  installments_total?: number | null;
  next_due_date?: string;
  updated_at?: string;
  membership?: MembershipId | null;
  renewed_at?: string | null;
  amount?: number;
  currency?: string;
  billing_interval?: BillingInterval;
  billing_day?: number;
}

export interface PaymentPatch {
  status: PaymentStatus;
  resolved_at: string;
}

export interface BillingStore {
  /** Mitglieder mit Status "active", deren Fälligkeit <= today ist */
  findDueMembers(today: string): Promise<DueMemberRow[]>;
  /** Offene Zahlungen anlegen; existiert (member_id, due_date) schon, wird sie ignoriert */
  insertPendingPayments(rows: NewPaymentRow[]): Promise<void>;
  setMembersStatus(ids: string[], status: MemberStatus, updatedAt: string): Promise<void>;
  getPayment(id: string): Promise<PaymentWithBillingInfo | null>;
  getMember(id: string): Promise<MemberBasics | null>;
  updatePayment(id: string, patch: PaymentPatch): Promise<void>;
  updateMember(id: string, patch: MemberPatch): Promise<void>;
  insertMember(row: NewMemberRow): Promise<{ id: string }>;
  /** Bereits erhaltene Zahlung protokollieren (z. B. Komplettzahlung beim Anlegen) */
  insertPaidPayment(row: NewPaidPaymentRow): Promise<void>;
}
