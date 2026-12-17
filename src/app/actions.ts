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
  createMember,
  markPaymentPaid,
  markPaymentUnpaid,
  renewMember,
  type BillingContext,
} from "@/lib/billing";
import { supabaseBillingStore } from "@/lib/billing-store.supabase";
import { dayOfMonth, formatDate, todayISO } from "@/lib/dates";
import { getI18n } from "@/lib/i18n/server";
import { MEMBERSHIP_IDS, PROGRAM_IDS, type MembershipId, type ProgramId } from "@/lib/programs";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type FormState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  ts?: number;
};

export type ActionResult = { ok: boolean; message?: string };

const billing: BillingContext = { store: supabaseBillingStore };

function refreshAll() {
  revalidatePath("/", "layout");
}

function buildSchemas(t: Dictionary) {
  const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t.validation.dateInvalid);

  const optionalText = z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v));

  const memberBase = z.object({
    name: z.string().trim().min(1, t.validation.nameMissing),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email(t.validation.emailInvalid)),
    phone: optionalText,
    budget: optionalText,
    notes: optionalText,
  });

  return {
    createSchema: memberBase.extend({
      program: z.enum(PROGRAM_IDS as [ProgramId, ...ProgramId[]], {
        error: t.validation.programMissing,
      }),
      start_date: isoDate,
      payment_option: z.enum(["installments", "full"]).default("installments"),
    }),
    updateSchema: memberBase.extend({ id: z.uuid(), next_due_date: isoDate }),
  };
}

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
  const { t } = await getI18n();
  const { createSchema, updateSchema } = buildSchemas(t);
  const sb = getSupabase();
  const id = str(fd, "id");
  const common = {
    name: str(fd, "name"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    budget: str(fd, "budget"),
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
        program: str(fd, "program"),
        payment_option: str(fd, "payment_option") || undefined,
        start_date: str(fd, "start_date"),
      });
      if (!parsed.success) {
        return { ok: false, errors: fieldErrors(parsed.error) };
      }
      // Ratenplan kommt fest aus dem Programm (siehe lib/billing.ts → buildNewMember)
      await createMember(billing, parsed.data);
    }

    // Neu angelegt oder Datum geändert und schon erreicht → direkt fällig
    await checkDuePayments(billing);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : t.common.unknownError };
  }

  refreshAll();
  return { ok: true, ts: Date.now() };
}

async function run(fn: () => Promise<void>): Promise<ActionResult> {
  await requireSession();
  try {
    await fn();
  } catch (e) {
    const { t } = await getI18n();
    return { ok: false, message: e instanceof Error ? e.message : t.common.unknownError };
  }
  refreshAll();
  return { ok: true };
}

export async function renewMemberAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireSession();
  const { t } = await getI18n();
  const parsed = z
    .object({
      member_id: z.uuid(),
      membership: z.enum(MEMBERSHIP_IDS as [MembershipId, ...MembershipId[]], {
        error: t.validation.programMissing,
      }),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t.validation.dateInvalid),
      first_paid: z.boolean(),
    })
    .safeParse({
      member_id: str(fd, "member_id"),
      membership: str(fd, "membership"),
      start_date: str(fd, "start_date"),
      first_paid: fd.get("first_paid") === "on",
    });
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  try {
    const { member_id, ...input } = parsed.data;
    await renewMember(billing, member_id, input);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : t.common.unknownError };
  }
  refreshAll();
  return { ok: true, ts: Date.now() };
}

export async function markPaidAction(paymentId: string): Promise<ActionResult> {
  return run(() => markPaymentPaid(billing, z.uuid().parse(paymentId)));
}

export async function markUnpaidAction(paymentId: string): Promise<ActionResult> {
  return run(() => markPaymentUnpaid(billing, z.uuid().parse(paymentId)));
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
      const { data: m } = await sb
        .from("members")
        .select("installments_paid, installments_total")
        .eq("id", id)
        .single();
      const done = m ? m.installments_paid >= m.installments_total : false;
      const { error } = await sb
        .from("members")
        .update({ status: done ? "completed" : "active", updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
      await checkDuePayments(billing);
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
  const { locale, t } = await getI18n();
  try {
    const { created } = await checkDuePayments(billing);
    refreshAll();
    return {
      ok: true,
      message:
        created === 0
          ? t.due.checkNone(formatDate(todayISO(), locale))
          : t.due.checkCreated(created),
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : t.common.unknownError };
  }
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
