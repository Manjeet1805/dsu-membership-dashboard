/**
 * Kundenwert: Was hat ein Kunde insgesamt schon bezahlt?
 * Zählt nur Zahlungen mit Status "paid" (alle in derselben Währung).
 */
export function sumPaidByMember(
  payments: { member_id: string; amount: number | string | null; status?: string }[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const p of payments) {
    if (p.status !== undefined && p.status !== "paid") continue;
    const amount = Number(p.amount ?? 0);
    if (!Number.isFinite(amount)) continue;
    totals.set(p.member_id, (totals.get(p.member_id) ?? 0) + amount);
  }
  return totals;
}
