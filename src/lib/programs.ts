/**
 * Coaching-Programme mit festen Ratenplänen (laut Logan, Dez 2026).
 * Alle Raten sind monatlich. Die erste Rate ist 1 Monat nach dem Startdatum fällig.
 * Preise/Raten hier ändern – neue Mitglieder übernehmen dann den neuen Plan.
 */
export type ProgramId = "platinum" | "gold";

export interface Program {
  id: ProgramId;
  name: string;
  currency: "USD" | "EUR";
  installments: number;
  installmentAmount: number;
}

export const PROGRAMS: Record<ProgramId, Program> = {
  platinum: {
    id: "platinum",
    name: "Platinum",
    currency: "USD",
    installments: 2,
    installmentAmount: 1000,
  },
  gold: {
    id: "gold",
    name: "Gold",
    currency: "EUR",
    installments: 4,
    installmentAmount: 850,
  },
};

export const PROGRAM_IDS = Object.keys(PROGRAMS) as ProgramId[];

export function programTotal(p: Program): number {
  return p.installments * p.installmentAmount;
}
