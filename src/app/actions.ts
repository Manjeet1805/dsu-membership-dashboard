"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/session-token";
import { getSupabase } from "@/lib/supabase";
import {
  checkDuePayments,
  markPaymentPaid,
  markPaymentUnpaid,
} from "@/lib/billing";
import { dayOfMonth, nextDueDate, todayISO } from "@/lib/dates";

export type FormState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  ts?: number;
};

export type ActionResult = { ok: boolean; message?: string };

function refreshAll() {
  revalidatePath("/", "layout");
}

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte ein gültiges Datum wählen.");

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));

const memberBase = z.object({
  name: z.string().trim().min(1, "Name fehlt."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Bitte eine gültige E-Mail eingeben.")),
  phone: optionalText,
  budget: optionalText,
  amount: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === "") return null;
      const n = Number(v.replace(",", "."));
      if (!Number.isFinite(n) || n < 0) {
        ctx.addIssue({ code: "custom", message: "Ungültiger Betrag." });
        return z.NEVER;
      }
      return Math.round(n * 100) / 100;
    }),
  billing_interval: z.enum(["monthly", "semiannual"], {
    error: "Bitte Zahlungsrhythmus wählen.",
  }),
  notes: optionalText,
});

const createSchema = memberBase.extend({
  start_date: isoDate,
  first_paid: z.boolean(),
});

const updateSchema = memberBase.extend({
  id: z.uuid(),
  next_due_date: isoDate,
});

function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export async function saveMemberAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireSession();
  const sb = getSupabase();
  const id = str(fd, "id");
  const common = {
    name: str(fd, "name"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    budget: str(fd, "budget"),
    amount: str(fd, "amount"),
    billing_interval: str(fd, "billing_interval"),
    notes: str(fd, "notes"),
  };

  try {
    if (id) {
      const parsed = updateSchema.safeParse({
        ...common,
        id,
        next_due_date: str(fd, "next_due_date"),
      });
      if (!parsed.success) {
        return { ok: false, errors: fieldErrors(parsed.error) };
      }
      const { id: memberId, ...values } = parsed.data;
      const { error } = await sb
        .from("members")
        .update({
          ...values,
          billing_day: dayOfMonth(values.next_due_date),
          updated_at: new Date().toISOString(),
        })
        .eq("id", memberId);
      if (error) return { ok: false, message: error.message };
    } else {
      const parsed = createSchema.safeParse({
        ...common,
        start_date: str(fd, "start_date"),
        first_paid: fd.get("first_paid") === "on",
      });
      if (!parsed.success) {
        return { ok: false, errors: fieldErrors(parsed.error) };
      }
      const { first_paid, ...values } = parsed.data;
      const billingDay = dayOfMonth(values.start_date);
      const next = first_paid
        ? nextDueDate(values.start_date, values.billing_interval, billingDay)
        : values.start_date;

      const { data: created, error } = await sb
        .from("members")
        .insert({
          ...values,
          billing_day: billingDay,
          next_due_date: next,
          status: "active",
        })
        .select("id")
        .single();
      if (error || !created) {
        return { ok: false, message: error?.message ?? "Speichern fehlgeschlagen." };
      }

      if (first_paid) {
        await sb.from("payments").insert({
          member_id: created.id,
          due_date: values.start_date,
          amount: values.amount,
          status: "paid",
          resolved_at: new Date().toISOString(),
        });
      }
    }

    // Neu angelegt oder Datum geändert und schon erreicht → direkt fällig
    await checkDuePayments();
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Unbekannter Fehler." };
  }

  refreshAll();
  return { ok: true, ts: Date.now() };
}

async function run(fn: () => Promise<void>): Promise<ActionResult> {
  await requireSession();
  try {
    await fn();
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Unbekannter Fehler." };
  }
  refreshAll();
  return { ok: true };
}

export async function markPaidAction(paymentId: string): Promise<ActionResult> {
  return run(() => markPaymentPaid(z.uuid().parse(paymentId)));
}

export async function markUnpaidAction(paymentId: string): Promise<ActionResult> {
  return run(() => markPaymentUnpaid(z.uuid().parse(paymentId)));
}

export async function setMemberCancelledAction(
  memberId: string,
  cancelled: boolean,
): Promise<ActionResult> {
  return run(async () => {
    const id = z.uuid().parse(memberId);
    const sb = getSupabase();
    if (cancelled) {
      const { error } = await sb
        .from("members")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
      // offene Zahlungen dieses Mitglieds schließen
      await sb.from("payments").delete().eq("member_id", id).eq("status", "pending");
    } else {
      const { error } = await sb
        .from("members")
        .update({ status: "active", updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
      await checkDuePayments();
    }
  });
}

export async function deleteMemberAction(memberId: string): Promise<ActionResult> {
  return run(async () => {
    const { error } = await getSupabase()
      .from("members")
      .delete()
      .eq("id", z.uuid().parse(memberId));
    if (error) throw new Error(error.message);
  });
}

export async function runCheckAction(): Promise<ActionResult> {
  await requireSession();
  try {
    const { created } = await checkDuePayments();
    refreshAll();
    return {
      ok: true,
      message:
        created === 0
          ? `Stand ${todayISO().split("-").reverse().join(".")}: keine neuen fälligen Zahlungen.`
          : `${created} Zahlung${created === 1 ? "" : "en"} ist fällig.`,
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Unbekannter Fehler." };
  }
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
