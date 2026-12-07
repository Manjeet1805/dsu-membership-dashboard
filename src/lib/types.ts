export type BillingInterval = "monthly" | "semiannual";
export type MemberStatus = "active" | "due" | "unpaid" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "unpaid";

export interface Member {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  budget: string | null;
  amount: number | null;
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
  status: PaymentStatus;
  resolved_at: string | null;
  created_at: string;
}

export type PaymentMember = Pick<
  Member,
  "id" | "name" | "email" | "phone" | "billing_interval" | "status"
>;

export interface PaymentWithMember extends Payment {
  member: PaymentMember | null;
}

export const INTERVAL_MONTHS: Record<BillingInterval, number> = {
  monthly: 1,
  semiannual: 6,
};

export const INTERVAL_LABEL: Record<BillingInterval, string> = {
  monthly: "Monatlich",
  semiannual: "Alle 6 Monate",
};

export const STATUS_LABEL: Record<MemberStatus, string> = {
  active: "Aktiv",
  due: "Zahlung fällig",
  unpaid: "Nicht bezahlt",
  cancelled: "Gekündigt",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Offen",
  paid: "Bezahlt",
  unpaid: "Nicht bezahlt",
};
