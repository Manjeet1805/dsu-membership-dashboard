import type { MembershipId, ProgramId } from "./programs";

export type BillingInterval = "monthly" | "semiannual";
export type MemberStatus = "active" | "due" | "unpaid" | "completed" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "unpaid";

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  budget: string | null;
  program: ProgramId;
  amount: number | null;
  currency: string;
  /** null = laufende Renewal-Membership ohne Ende */
  installments_total: number | null;
  installments_paid: number;
  /** Renewal-Plan (null = noch im ursprünglichen Programm) */
  membership: MembershipId | null;
  renewed_at: string | null;
  billing_interval: BillingInterval;
  billing_day: number;
  start_date: string;
  next_due_date: string;
  status: MemberStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  /** Summe aller bezahlten Zahlungen (berechnet, nicht in der DB) */
  total_paid: number;
}

export interface Payment {
  id: string;
  member_id: string;
  due_date: string;
  amount: number | null;
  currency: string;
  installment_no: number | null;
  status: PaymentStatus;
  resolved_at: string | null;
  created_at: string;
}

export type PaymentMember = Pick<
  Member,
  | "id"
  | "name"
  | "email"
  | "phone"
  | "program"
  | "membership"
  | "installments_total"
  | "status"
>;

export interface PaymentWithMember extends Payment {
  member: PaymentMember | null;
}

export const INTERVAL_MONTHS: Record<BillingInterval, number> = {
  monthly: 1,
  semiannual: 6,
};
