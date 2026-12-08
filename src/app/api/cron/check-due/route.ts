import { checkDuePayments } from "@/lib/billing";
import { supabaseBillingStore } from "@/lib/billing-store.supabase";

/**
 * Wird von Vercel Cron täglich aufgerufen (siehe vercel.json).
 * Vercel schickt automatisch "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await checkDuePayments({ store: supabaseBillingStore });
    return Response.json({ ok: true, ...result });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unbekannter Fehler";
    console.error("[cron/check-due]", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
