import { describe, expect, it } from "vitest";
import { daysBetween, formatDate, nextDueDate, relativeDays } from "@/lib/dates";
import { getDictionary } from "@/lib/i18n/dictionaries";

describe("nextDueDate", () => {
  it("springt genau einen Monat weiter", () => {
    expect(nextDueDate("2026-12-08", "monthly", 8)).toBe("2027-01-08");
  });

  it("hält den Abrechnungstag am Monatsende stabil (31. → 28.02. → 31.03.)", () => {
    const feb = nextDueDate("2026-01-31", "monthly", 31);
    expect(feb).toBe("2026-02-28");
    const mar = nextDueDate(feb, "monthly", 31);
    expect(mar).toBe("2026-03-31");
    expect(nextDueDate(mar, "monthly", 31)).toBe("2026-04-30");
  });

  it("beachtet Schaltjahre", () => {
    expect(nextDueDate("2028-01-30", "monthly", 30)).toBe("2028-02-29");
  });

  it("geht über den Jahreswechsel", () => {
    expect(nextDueDate("2026-11-15", "monthly", 15)).toBe("2026-12-15");
    expect(nextDueDate("2026-12-15", "monthly", 15)).toBe("2027-01-15");
  });
});

describe("relativeDays / daysBetween", () => {
  const en = getDictionary("en");
  const de = getDictionary("de");

  it("zählt Kalendertage", () => {
    expect(daysBetween("2026-12-01", "2026-12-08")).toBe(7);
    expect(daysBetween("2026-12-08", "2026-12-01")).toBe(-7);
  });

  it("formuliert relativ in beiden Sprachen", () => {
    expect(relativeDays("2026-12-08", "2026-12-08", en)).toBe("today");
    expect(relativeDays("2026-12-09", "2026-12-08", en)).toBe("tomorrow");
    expect(relativeDays("2026-12-12", "2026-12-08", en)).toBe("in 4 days");
    expect(relativeDays("2026-12-05", "2026-12-08", en)).toBe("3 days ago");
    expect(relativeDays("2026-12-05", "2026-12-08", de)).toBe("seit 3 Tagen");
  });

  it("formatiert Datum je Sprache", () => {
    expect(formatDate("2026-12-08", "de")).toBe("08.12.2026");
    expect(formatDate("2026-12-08", "en")).toBe("Dec 8, 2026");
  });
});
