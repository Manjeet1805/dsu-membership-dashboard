import { describe, expect, it } from "vitest";
import { sumPaidByMember } from "@/lib/value";
import { isVip, VIP_THRESHOLD } from "@/lib/programs";

describe("Kundenwert (bisher bezahlt)", () => {
  it("summiert nur bezahlte Zahlungen pro Mitglied", () => {
    const totals = sumPaidByMember([
      { member_id: "a", amount: 900, status: "paid" },
      { member_id: "a", amount: 900, status: "paid" },
      { member_id: "a", amount: 167, status: "pending" },
      { member_id: "b", amount: "875.00", status: "paid" },
      { member_id: "b", amount: 875, status: "unpaid" },
      { member_id: "c", amount: null, status: "paid" },
    ]);
    expect(totals.get("a")).toBe(1800);
    expect(totals.get("b")).toBe(875);
    expect(totals.get("c")).toBe(0);
    expect(totals.get("d")).toBeUndefined();
  });

  it("ohne Status-Feld zählt jede Zeile (Abfrage filtert schon auf 'paid')", () => {
    const totals = sumPaidByMember([
      { member_id: "a", amount: 617 },
      { member_id: "a", amount: 617 },
    ]);
    expect(totals.get("a")).toBe(1234);
  });

  it("VIP ab der Schwelle", () => {
    expect(isVip(VIP_THRESHOLD - 1)).toBe(false);
    expect(isVip(VIP_THRESHOLD)).toBe(true);
    expect(isVip(3500 + 167)).toBe(true);
    expect(isVip(1800)).toBe(false);
  });
});
