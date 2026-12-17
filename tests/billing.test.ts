import { beforeEach, describe, expect, it } from "vitest";
import {
  buildNewMember,
  checkDuePayments,
  createMember,
  markPaymentPaid,
  markPaymentUnpaid,
  renewMember,
  type BillingContext,
  type NewMemberInput,
} from "@/lib/billing";
import { MemoryBillingStore } from "./support/memory-store";

const NOW = "2026-12-08T10:00:00.000Z";

function input(overrides: Partial<NewMemberInput> = {}): NewMemberInput {
  return {
    name: "Test Member",
    email: "test@example.com",
    phone: null,
    budget: "$1000-$2500",
    notes: null,
    program: "platinum",
    start_date: "2026-12-08",
    ...overrides,
  };
}

let store: MemoryBillingStore;

/** Kontext für einen bestimmten Tag – simuliert, dass der Cron an diesem Tag läuft */
function on(today: string): BillingContext {
  return { store, today, now: () => NOW };
}

/** Einzige offene Zahlung eines Mitglieds (= die Notification) */
function pendingOf(memberId: string) {
  const pending = store.pendingPayments(memberId);
  expect(pending).toHaveLength(1);
  return pending[0];
}

beforeEach(() => {
  store = new MemoryBillingStore();
});

describe("Mitglied anlegen", () => {
  it("Platinum: 2 Raten à 900 USD, 1. Rate einen Monat nach Start", () => {
    const row = buildNewMember(input({ program: "platinum", start_date: "2026-12-08" }));
    expect(row).toMatchObject({
      program: "platinum",
      amount: 900,
      currency: "USD",
      installments_total: 2,
      installments_paid: 0,
      billing_interval: "monthly",
      billing_day: 8,
      next_due_date: "2027-01-08",
      status: "active",
    });
  });

  it("Gold: 4 Raten à 875 USD", () => {
    const row = buildNewMember(input({ program: "gold", start_date: "2026-12-08" }));
    expect(row).toMatchObject({
      amount: 875,
      currency: "USD",
      installments_total: 4,
      next_due_date: "2027-01-08",
    });
  });

  it("Start am 31. → erste Rate am Monatsende (28.02.)", () => {
    const row = buildNewMember(input({ start_date: "2027-01-31" }));
    expect(row.billing_day).toBe(31);
    expect(row.next_due_date).toBe("2027-02-28");
  });

  it("legt beim Anlegen noch keine Zahlung/Notification an", async () => {
    await createMember(on("2026-12-08"), input());
    expect(store.payments).toHaveLength(0);
    expect(store.members[0].status).toBe("active");
  });

  it("Startdatum weit in der Vergangenheit → 1. Rate sofort fällig", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ start_date: "2026-10-01" }));
    const p = pendingOf(id);
    expect(p.due_date).toBe("2026-11-01");
    expect(p.installment_no).toBe(1);
    expect(store.member(id).status).toBe("due");
  });

  it("unbekanntes Programm wird abgelehnt", () => {
    expect(() => buildNewMember(input({ program: "silver" as never }))).toThrow();
  });
});

describe("Cron-Job: checkDuePayments", () => {
  it("vor dem Fälligkeitstag: keine Notification", async () => {
    const { id } = await createMember(on("2026-12-08"), input());
    const res = await checkDuePayments(on("2027-01-07"));
    expect(res.created).toBe(0);
    expect(store.pendingPayments(id)).toHaveLength(0);
    expect(store.member(id).status).toBe("active");
  });

  it("am Fälligkeitstag: offene Zahlung + Status 'due'", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    const res = await checkDuePayments(on("2027-01-08"));
    expect(res.created).toBe(1);

    const p = pendingOf(id);
    expect(p).toMatchObject({
      due_date: "2027-01-08",
      amount: 875,
      currency: "USD",
      installment_no: 1,
      status: "pending",
    });
    expect(store.member(id).status).toBe("due");
  });

  it("läuft der Cron verspätet (z. B. Ausfall), wird die Rate trotzdem erkannt", async () => {
    const { id } = await createMember(on("2026-12-08"), input());
    await checkDuePayments(on("2027-01-11"));
    expect(pendingOf(id).due_date).toBe("2027-01-08");
  });

  it("mehrfach am selben Tag → keine doppelten Notifications", async () => {
    const { id } = await createMember(on("2026-12-08"), input());
    await checkDuePayments(on("2027-01-08"));
    await checkDuePayments(on("2027-01-08"));
    const second = await checkDuePayments(on("2027-01-09"));
    expect(second.created).toBe(0); // Mitglied ist schon 'due'
    expect(store.paymentsOf(id)).toHaveLength(1);
  });

  it("erfasst mehrere Mitglieder in einem Lauf, ignoriert nicht fällige", async () => {
    const a = await createMember(on("2026-12-08"), input({ name: "A" }));
    const b = await createMember(on("2026-12-08"), input({ name: "B", program: "gold" }));
    const c = await createMember(on("2026-12-08"), input({ name: "C", start_date: "2026-12-20" }));
    const res = await checkDuePayments(on("2027-01-08"));
    expect(res.created).toBe(2);
    expect(store.pendingPayments(a.id)).toHaveLength(1);
    expect(store.pendingPayments(b.id)).toHaveLength(1);
    expect(store.pendingPayments(c.id)).toHaveLength(0);
  });

  it("gekündigte, abgeschlossene und nicht-bezahlte Mitglieder bekommen keine neue Notification", async () => {
    const a = await createMember(on("2026-12-08"), input());
    const b = await createMember(on("2026-12-08"), input());
    const c = await createMember(on("2026-12-08"), input());
    await store.updateMember(a.id, { status: "cancelled" });
    await store.updateMember(b.id, { status: "completed" });
    await store.updateMember(c.id, { status: "unpaid" });
    const res = await checkDuePayments(on("2027-03-01"));
    expect(res.created).toBe(0);
    expect(store.payments).toHaveLength(0);
  });
});

describe("Bezahlt eintragen", () => {
  it("Rate bezahlt → Zähler +1, nächste Fälligkeit +1 Monat, wieder aktiv", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await checkDuePayments(on("2027-01-08"));
    const p = pendingOf(id);

    await markPaymentPaid(on("2027-01-08"), p.id);

    const m = store.member(id);
    expect(m.installments_paid).toBe(1);
    expect(m.next_due_date).toBe("2027-02-08");
    expect(m.status).toBe("active");
    expect(store.payments.find((x) => x.id === p.id)).toMatchObject({
      status: "paid",
      resolved_at: NOW,
    });
    expect(store.pendingPayments(id)).toHaveLength(0);
  });

  it("Timer startet neu: nächste Notification erst im Folgemonat", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await checkDuePayments(on("2027-01-08"));
    await markPaymentPaid(on("2027-01-08"), pendingOf(id).id);

    expect((await checkDuePayments(on("2027-02-07"))).created).toBe(0);
    await checkDuePayments(on("2027-02-08"));
    expect(pendingOf(id)).toMatchObject({ due_date: "2027-02-08", installment_no: 2 });
  });

  it("doppelt auf 'Bezahlt' klicken zählt nur einmal", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await checkDuePayments(on("2027-01-08"));
    const p = pendingOf(id);
    await markPaymentPaid(on("2027-01-08"), p.id);
    await markPaymentPaid(on("2027-01-08"), p.id);
    expect(store.member(id).installments_paid).toBe(1);
  });

  it("sehr spät bestätigt → nächste Rate ist sofort wieder fällig", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await checkDuePayments(on("2027-01-08"));
    // erst am 15.02. bestätigt – Rate 2 (08.02.) ist da schon fällig
    await markPaymentPaid(on("2027-02-15"), pendingOf(id).id);
    expect(pendingOf(id)).toMatchObject({ due_date: "2027-02-08", installment_no: 2 });
    expect(store.member(id).status).toBe("due");
  });

  it("unbekannte Zahlung → Fehler", async () => {
    await expect(markPaymentPaid(on("2027-01-08"), "nope")).rejects.toThrow("Payment not found");
  });
});

describe("Nicht bezahlt eintragen", () => {
  it("→ Status 'unpaid', Zahlung 'unpaid', keine weiteren Notifications", async () => {
    const { id } = await createMember(on("2026-12-08"), input());
    await checkDuePayments(on("2027-01-08"));
    const p = pendingOf(id);

    await markPaymentUnpaid(on("2027-01-09"), p.id);

    expect(store.member(id).status).toBe("unpaid");
    expect(store.member(id).installments_paid).toBe(0);
    expect(store.payments.find((x) => x.id === p.id)?.status).toBe("unpaid");
    expect(store.pendingPayments(id)).toHaveLength(0);

    // Folgemonate: bleibt in "Nicht bezahlt", keine neue Notification
    expect((await checkDuePayments(on("2027-03-08"))).created).toBe(0);
  });

  it("'Doch bezahlt' → zählt die Rate, Plan läuft ab ursprünglichem Datum weiter", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await checkDuePayments(on("2027-01-08"));
    const p = pendingOf(id);
    await markPaymentUnpaid(on("2027-01-09"), p.id);

    await markPaymentPaid(on("2027-01-20"), p.id);

    const m = store.member(id);
    expect(m.status).toBe("active");
    expect(m.installments_paid).toBe(1);
    expect(m.next_due_date).toBe("2027-02-08");
  });

  it("bereits bezahlte Rate kann nicht auf 'nicht bezahlt' gesetzt werden", async () => {
    const { id } = await createMember(on("2026-12-08"), input());
    await checkDuePayments(on("2027-01-08"));
    const p = pendingOf(id);
    await markPaymentPaid(on("2027-01-08"), p.id);
    await expect(markPaymentUnpaid(on("2027-01-08"), p.id)).rejects.toThrow();
  });
});

describe("Kompletter Ratenplan", () => {
  /** Simuliert jeden Monat: Cron läuft am Fälligkeitstag, Rate wird als bezahlt markiert */
  async function payAllMonthly(memberId: string, dueDates: string[], firstInstallment = 1) {
    for (const [i, day] of dueDates.entries()) {
      const res = await checkDuePayments(on(day));
      expect(res.created, `Notification am ${day}`).toBe(1);
      const p = pendingOf(memberId);
      expect(p.installment_no).toBe(firstInstallment + i);
      expect(p.due_date).toBe(day);
      await markPaymentPaid(on(day), p.id);
    }
  }

  it("Platinum: 2 Monate, danach 'completed' und keine Notifications mehr", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "platinum" }));
    await payAllMonthly(id, ["2027-01-08", "2027-02-08"]);

    const m = store.member(id);
    expect(m.status).toBe("completed");
    expect(m.installments_paid).toBe(2);

    const paid = store.paymentsOf(id).filter((p) => p.status === "paid");
    expect(paid.reduce((s, p) => s + (p.amount ?? 0), 0)).toBe(1800);

    for (const day of ["2027-03-08", "2027-06-08", "2028-01-08"]) {
      expect((await checkDuePayments(on(day))).created).toBe(0);
    }
  });

  it("Gold: 4 aufeinanderfolgende Monate à 875 USD, danach 'completed'", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await payAllMonthly(id, ["2027-01-08", "2027-02-08", "2027-03-08", "2027-04-08"]);

    const m = store.member(id);
    expect(m.status).toBe("completed");
    expect(m.installments_paid).toBe(4);

    const paid = store.paymentsOf(id).filter((p) => p.status === "paid");
    expect(paid).toHaveLength(4);
    expect(paid.every((p) => p.currency === "USD" && p.amount === 875)).toBe(true);
    expect((await checkDuePayments(on("2027-05-08"))).created).toBe(0);
  });

  it("Gold mit einer ausgefallenen und nachgeholten Rate endet trotzdem nach 4 Raten", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await payAllMonthly(id, ["2027-01-08"]);

    await checkDuePayments(on("2027-02-08"));
    const missed = pendingOf(id);
    await markPaymentUnpaid(on("2027-02-10"), missed.id);
    expect((await checkDuePayments(on("2027-02-20"))).created).toBe(0);
    await markPaymentPaid(on("2027-02-25"), missed.id); // doch bezahlt

    expect(store.member(id).installments_paid).toBe(2);

    await payAllMonthly(id, ["2027-03-08", "2027-04-08"], 3);
    expect(store.member(id)).toMatchObject({ status: "completed", installments_paid: 4 });
    expect((await checkDuePayments(on("2027-05-08"))).created).toBe(0);
  });
});

describe("Komplett bezahlt (keine Raten)", () => {
  it("Platinum komplett: 1 × $1,800, sofort abgeschlossen", () => {
    const row = buildNewMember(input({ program: "platinum", payment_option: "full" }));
    expect(row).toMatchObject({
      amount: 1800,
      currency: "USD",
      installments_total: 1,
      installments_paid: 1,
      status: "completed",
    });
  });

  it("Gold komplett: 1 × $3,500", () => {
    const row = buildNewMember(input({ program: "gold", payment_option: "full" }));
    expect(row).toMatchObject({ amount: 3500, installments_total: 1, status: "completed" });
  });

  it("legt die Zahlung direkt als bezahlt in der Historie an", async () => {
    const { id } = await createMember(
      on("2026-12-12"),
      input({ program: "platinum", payment_option: "full", start_date: "2026-11-20" }),
    );
    const payments = store.paymentsOf(id);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      status: "paid",
      amount: 1800,
      currency: "USD",
      due_date: "2026-11-20",
      installment_no: 1,
      resolved_at: NOW,
    });
  });

  it("bekommt nie eine Notification", async () => {
    const { id } = await createMember(on("2026-12-12"), input({ program: "gold", payment_option: "full" }));
    for (const day of ["2027-01-12", "2027-02-12", "2027-06-12", "2028-01-12"]) {
      expect((await checkDuePayments(on(day))).created).toBe(0);
    }
    expect(store.pendingPayments(id)).toHaveLength(0);
    expect(store.member(id).status).toBe("completed");
  });

  it("ohne Angabe bleibt es bei Ratenzahlung", () => {
    const row = buildNewMember(input({ program: "gold" }));
    expect(row).toMatchObject({ installments_total: 4, amount: 875, status: "active" });
  });
});

describe("Renewal-Membership", () => {
  /** Platinum komplett bezahlt → abgeschlossen, bereit zum Verlängern */
  async function completedMember() {
    const { id } = await createMember(
      on("2026-12-01"),
      input({ program: "platinum", payment_option: "full", start_date: "2026-12-01" }),
    );
    expect(store.member(id).status).toBe("completed");
    return id;
  }

  it("monatlich $167: erste Zahlung bei Verlängerung, nächste in 1 Monat", async () => {
    const id = await completedMember();
    await renewMember(on("2027-01-15"), id, { membership: "monthly", start_date: "2027-01-15" });

    const m = store.member(id);
    expect(m).toMatchObject({
      membership: "monthly",
      status: "active",
      amount: 167,
      currency: "USD",
      billing_interval: "monthly",
      installments_total: null,
      installments_paid: 1,
      next_due_date: "2027-02-15",
      renewed_at: "2027-01-15",
    });
    const renewalPayment = store.paymentsOf(id).find((p) => p.due_date === "2027-01-15");
    expect(renewalPayment).toMatchObject({ status: "paid", amount: 167 });
  });

  it("monatlich läuft unbegrenzt weiter (kein Abschluss nach X Raten)", async () => {
    const id = await completedMember();
    await renewMember(on("2027-01-15"), id, { membership: "monthly", start_date: "2027-01-15" });

    const months = ["2027-02-15", "2027-03-15", "2027-04-15", "2027-05-15", "2027-06-15", "2027-07-15", "2027-08-15"];
    for (const [i, day] of months.entries()) {
      expect((await checkDuePayments(on(day))).created, `Notification am ${day}`).toBe(1);
      const p = pendingOf(id);
      expect(p).toMatchObject({ due_date: day, amount: 167, installment_no: i + 2 });
      await markPaymentPaid(on(day), p.id);
    }
    expect(store.member(id)).toMatchObject({ status: "active", installments_paid: 8, next_due_date: "2027-09-15" });
  });

  it("6 Monate $617: Zahlung alle 6 Monate, dazwischen keine Notification", async () => {
    const id = await completedMember();
    await renewMember(on("2027-01-10"), id, { membership: "semiannual", start_date: "2027-01-10" });

    const m = store.member(id);
    expect(m).toMatchObject({ amount: 617, billing_interval: "semiannual", next_due_date: "2027-07-10" });

    for (const day of ["2027-02-10", "2027-04-10", "2027-07-09"]) {
      expect((await checkDuePayments(on(day))).created).toBe(0);
    }
    await checkDuePayments(on("2027-07-10"));
    const p = pendingOf(id);
    expect(p).toMatchObject({ amount: 617, installment_no: 2 });
    await markPaymentPaid(on("2027-07-10"), p.id);
    expect(store.member(id)).toMatchObject({ status: "active", next_due_date: "2028-01-10" });
  });

  it("ohne erhaltene erste Zahlung ist sie sofort fällig", async () => {
    const id = await completedMember();
    await renewMember(on("2027-01-15"), id, {
      membership: "monthly",
      start_date: "2027-01-15",
      first_paid: false,
    });
    expect(pendingOf(id)).toMatchObject({ due_date: "2027-01-15", amount: 167, installment_no: 1 });
    expect(store.member(id).status).toBe("due");
  });

  it("nicht bezahlt → landet unter 'Nicht bezahlt', 'Doch bezahlt' führt weiter", async () => {
    const id = await completedMember();
    await renewMember(on("2027-01-15"), id, { membership: "monthly", start_date: "2027-01-15" });
    await checkDuePayments(on("2027-02-15"));
    const p = pendingOf(id);
    await markPaymentUnpaid(on("2027-02-16"), p.id);
    expect(store.member(id).status).toBe("unpaid");
    expect((await checkDuePayments(on("2027-03-15"))).created).toBe(0);

    await markPaymentPaid(on("2027-02-20"), p.id);
    expect(store.member(id)).toMatchObject({ status: "active", next_due_date: "2027-03-15" });
  });

  it("gekündigte Membership bekommt keine Notifications mehr und kann neu verlängert werden", async () => {
    const id = await completedMember();
    await renewMember(on("2027-01-15"), id, { membership: "monthly", start_date: "2027-01-15" });
    await store.updateMember(id, { status: "cancelled" });
    expect((await checkDuePayments(on("2027-05-15"))).created).toBe(0);

    await renewMember(on("2027-06-01"), id, { membership: "semiannual", start_date: "2027-06-01" });
    expect(store.member(id)).toMatchObject({ membership: "semiannual", status: "active", next_due_date: "2027-12-01" });
  });

  it("laufende Mitglieder (noch im Ratenplan) können nicht verlängert werden", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    await expect(
      renewMember(on("2027-01-01"), id, { membership: "monthly", start_date: "2027-01-01" }),
    ).rejects.toThrow("Only completed or cancelled");
  });

  it("Gold-Ratenplan abgeschlossen → Renewal möglich, Historie bleibt", async () => {
    const { id } = await createMember(on("2026-12-08"), input({ program: "gold" }));
    for (const day of ["2027-01-08", "2027-02-08", "2027-03-08", "2027-04-08"]) {
      await checkDuePayments(on(day));
      await markPaymentPaid(on(day), pendingOf(id).id);
    }
    expect(store.member(id).status).toBe("completed");
    await renewMember(on("2027-04-20"), id, { membership: "monthly", start_date: "2027-04-20" });

    const paid = store.paymentsOf(id).filter((p) => p.status === "paid");
    expect(paid).toHaveLength(5);
    expect(paid.reduce((s, p) => s + (p.amount ?? 0), 0)).toBe(4 * 875 + 167);
  });
});
