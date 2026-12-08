import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Datenbank-Logik wird gemockt – hier geht es nur darum, ob der Cron-Endpoint
// richtig geschützt ist und den Check auslöst.
const checkDuePayments = vi.fn();
vi.mock("@/lib/billing", () => ({ checkDuePayments: (...a: unknown[]) => checkDuePayments(...a) }));
vi.mock("@/lib/billing-store.supabase", () => ({ supabaseBillingStore: { mocked: true } }));

const { GET } = await import("@/app/api/cron/check-due/route");

function request(auth?: string) {
  return new Request("http://localhost/api/cron/check-due", {
    headers: auth ? { authorization: auth } : {},
  });
}

describe("GET /api/cron/check-due", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "test-secret");
    checkDuePayments.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("ohne Authorization-Header → 401, Check läuft nicht", async () => {
    const res = await GET(request());
    expect(res.status).toBe(401);
    expect(checkDuePayments).not.toHaveBeenCalled();
  });

  it("mit falschem Secret → 401", async () => {
    const res = await GET(request("Bearer wrong"));
    expect(res.status).toBe(401);
    expect(checkDuePayments).not.toHaveBeenCalled();
  });

  it("ohne gesetztes CRON_SECRET ist der Endpoint gesperrt", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await GET(request("Bearer "));
    expect(res.status).toBe(401);
  });

  it("mit richtigem Secret (wie Vercel Cron) → Check läuft einmal, 200", async () => {
    checkDuePayments.mockResolvedValue({ created: 3 });
    const res = await GET(request("Bearer test-secret"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, created: 3 });
    expect(checkDuePayments).toHaveBeenCalledTimes(1);
    expect(checkDuePayments).toHaveBeenCalledWith({ store: { mocked: true } });
  });

  it("Fehler im Check → 500 mit Fehlermeldung", async () => {
    checkDuePayments.mockRejectedValue(new Error("db down"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await GET(request("Bearer test-secret"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "db down" });
    spy.mockRestore();
  });
});

describe("vercel.json", () => {
  it("plant den Cron täglich auf den richtigen Endpoint", async () => {
    const { readFile } = await import("node:fs/promises");
    const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
    expect(config.crons).toEqual([{ path: "/api/cron/check-due", schedule: "0 5 * * *" }]);
  });
});
