/**
 * Coaching-Programme mit festen Ratenplänen (laut Logan, Dez 2026).
 * Alle Raten sind monatlich. Die erste Rate ist 1 Monat nach dem Startdatum fällig.
 * Preise/Raten hier ändern – neue Mitglieder übernehmen dann den neuen Plan.
 */
export type ProgramId = "platinum" | "gold";

export interface Program {
  id: ProgramId;
  name: string;
  currency: "USD";
  installments: number;
  installmentAmount: number;
}

export const PROGRAMS: Record<ProgramId, Program> = {
  platinum: {
    id: "platinum",
    name: "Platinum",
    currency: "USD",
    installments: 2,
    installmentAmount: 900,
  },
  gold: {
    id: "gold",
    name: "Gold",
    currency: "USD",
    installments: 4,
    installmentAmount: 875,
  },
};

export const PROGRAM_IDS = Object.keys(PROGRAMS) as ProgramId[];

export function programTotal(p: Program): number {
  return p.installments * p.installmentAmount;
}

/**
 * Renewal-Memberships: Fortsetzung nach Ende des Coachings.
 * Laufen ohne festes Ende weiter, bis das Mitglied gekündigt wird.
 */
export type MembershipId = "monthly" | "semiannual";

export interface Membership {
  id: MembershipId;
  /** Abstand zwischen zwei Zahlungen */
  interval: "monthly" | "semiannual";
  amount: number;
  currency: "USD";
}

export const MEMBERSHIPS: Record<MembershipId, Membership> = {
  monthly: { id: "monthly", interval: "monthly", amount: 167, currency: "USD" },
  semiannual: { id: "semiannual", interval: "semiannual", amount: 617, currency: "USD" },
};

export const MEMBERSHIP_IDS = Object.keys(MEMBERSHIPS) as MembershipId[];

/** Ab dieser Summe bisher bezahlter Beträge gilt ein Kunde als VIP */
export const VIP_THRESHOLD = 3000;

export function isVip(totalPaid: number): boolean {
  return totalPaid >= VIP_THRESHOLD;
}
