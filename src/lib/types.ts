import type { ProgramId } from "./programs";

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
  installments_total: number;
  installments_paid: number;
  billing_interval: BillingInterval;
  billing_day: number;
  start_date: string;
  next_due_date: string;
  status: MemberStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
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
  "id" | "name" | "email" | "phone" | "program" | "installments_total" | "status"
>;

export interface PaymentWithMember extends Payment {
  member: PaymentMember | null;
}

export const INTERVAL_MONTHS: Record<BillingInterval, number> = {
  monthly: 1,
  semiannual: 6,
};
