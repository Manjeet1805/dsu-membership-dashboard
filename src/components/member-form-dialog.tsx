"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { LoaderCircle, Plus, X } from "lucide-react";
import { saveMemberAction, type FormState } from "@/app/actions";
import type { Member } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { dayOfMonth, formatDate, nextDueDate } from "@/lib/dates";
import { PROGRAM_IDS, PROGRAMS, programTotal, type ProgramId } from "@/lib/programs";
import { PaymentProgress, PlanBadge } from "./ui";

const BUDGET_OPTIONS = ["$300", "$500-$1000", "$1000-$2500", "$2500+"];

function Field({
  label,
  error,
  children,
  className = "",
}: {
  label: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-rose-400">{error}</span>}
    </label>
  );
}

function MemberForm({
  member,
  today,
  onDone,
}: {
  member?: Member;
  today: string;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveMemberAction,
    { ok: false },
  );
  const e = state.errors ?? {};
  const editing = Boolean(member);
  const { t, locale } = useI18n();
  const [program, setProgram] = useState<ProgramId>(member?.program ?? "platinum");
  const [startDate, setStartDate] = useState(today);
  const [paymentOption, setPaymentOption] = useState<"installments" | "full">("installments");
  const paidInFull = paymentOption === "full";
  const plan = PROGRAMS[program];
  const money = (v: number) => formatMoney(v, locale, plan.currency);
  const firstDue = /^\d{4}-\d{2}-\d{2}$/.test(startDate)
    ? nextDueDate(startDate, "monthly", dayOfMonth(startDate))
    : null;

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, state.ts, onDone]);

  return (
    <form action={action} className="space-y-5">
      {member && <input type="hidden" name="id" value={member.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.form.name} error={e.name} className="sm:col-span-2">
          <input name="name" defaultValue={member?.name} className="input" placeholder="Max Mustermann" required />
        </Field>
        <Field label={t.form.email} error={e.email}>
          <input name="email" type="email" defaultValue={member?.email} className="input" placeholder="max@mail.com" required />
        </Field>
        <Field label={t.form.phone} error={e.phone}>
          <input name="phone" type="tel" defaultValue={member?.phone ?? ""} className="input" placeholder="+49 …" />
        </Field>
        <Field label={t.form.budget} error={e.budget} className="sm:col-span-2">
          <input name="budget" list="budget-options" defaultValue={member?.budget ?? ""} className="input" placeholder="$1000-$2500" />
          <datalist id="budget-options">
            {BUDGET_OPTIONS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>
      </div>

      {editing && member ? (
        <>
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="label mb-0">{t.form.planTitle}</span>
              <PlanBadge program={member.program} membership={member.membership} t={t} />
            </div>
            <p className="mt-2 text-sm text-slate-200">
              {member.membership
                ? t.membership[member.membership].sub(
                    formatMoney(member.amount, locale, member.currency),
                  )
                : member.installments_total === 1 || member.installments_total === null
                ? t.form.paidInFullLine(formatMoney(member.amount, locale, member.currency))
                : t.form.planLine(
                    member.installments_total,
                    formatMoney(member.amount, locale, member.currency),
                  )}
            </p>
            <div className="mt-3">
              <PaymentProgress paid={member.installments_paid} total={member.installments_total} t={t} />
            </div>
            <p className="mt-2 text-xs text-slate-500">{t.form.planLocked}</p>
          </div>
          {member.status !== "completed" && (
            <Field label={t.form.nextDue} error={e.next_due_date}>
              <input name="next_due_date" type="date" defaultValue={member.next_due_date} className="input" required />
            </Field>
          )}
          {member.status === "completed" && (
            <input type="hidden" name="next_due_date" value={member.next_due_date} />
          )}
        </>
      ) : (
        <>
          <fieldset>
            <legend className="label">{t.form.program}</legend>
            <div className="grid grid-cols-2 gap-3">
              {PROGRAM_IDS.map((id) => {
                const p = PROGRAMS[id];
                return (
                  <label key={id} className="cursor-pointer">
                    <input
                      type="radio"
                      name="program"
                      value={id}
                      checked={program === id}
                      onChange={() => setProgram(id)}
                      className="peer sr-only"
                    />
                    <span
                      className={`block rounded-xl border bg-slate-950/60 px-4 py-3 transition peer-focus-visible:ring-2 peer-focus-visible:ring-teal-400/30 ${
                        program === id
                          ? id === "gold"
                            ? "border-amber-300/60 bg-amber-400/10"
                            : "border-slate-200/50 bg-slate-200/5"
                          : "border-slate-700 hover:border-slate-600"
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-100">{p.name}</span>
                      <span className="block text-xs text-slate-400">
                        {formatMoney(programTotal(p), locale, p.currency)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {e.program && <p className="mt-1 text-xs text-rose-400">{e.program}</p>}
          </fieldset>

          <fieldset>
            <legend className="label">{t.form.paymentOption}</legend>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  {
                    value: "installments",
                    title: t.form.optInstallments,
                    sub: `${plan.installments} × ${money(plan.installmentAmount)}`,
                  },
                  {
                    value: "full",
                    title: t.form.optFull,
                    sub: t.form.optFullSub(money(programTotal(plan))),
                  },
                ] as const
              ).map((o) => (
                <label key={o.value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="payment_option"
                    value={o.value}
                    checked={paymentOption === o.value}
                    onChange={() => setPaymentOption(o.value)}
                    className="peer sr-only"
                  />
                  <span
                    className={`block rounded-xl border bg-slate-950/60 px-4 py-3 transition peer-focus-visible:ring-2 peer-focus-visible:ring-teal-400/30 ${
                      paymentOption === o.value
                        ? "border-teal-400/60 bg-teal-500/10"
                        : "border-slate-700 hover:border-slate-600"
                    }`}
                  >
                    <span className="block text-sm font-semibold text-slate-100">{o.title}</span>
                    <span className="block text-xs text-slate-400">{o.sub}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field label={t.form.startDate} error={e.start_date}>
            <input
              name="start_date"
              type="date"
              value={startDate}
              onChange={(ev) => setStartDate(ev.target.value)}
              className="input"
              required
            />
            <span className="mt-1 block text-xs text-slate-500">
              {paidInFull ? t.form.startHintFull : t.form.startHint}
            </span>
          </Field>

          {/* Ratenplan – nur Anzeige, kommt fest aus dem Programm */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
            <span className="label">{t.form.planTitle}</span>
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">
                  {paidInFull ? t.form.planPayment : t.members.colProgress}
                </dt>
                <dd className="mt-0.5 font-medium text-slate-100">
                  {paidInFull
                    ? `1 × ${money(programTotal(plan))}`
                    : `${plan.installments} × ${money(plan.installmentAmount)}`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t.form.planTotal}</dt>
                <dd className="mt-0.5 font-medium text-slate-100">{money(programTotal(plan))}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {paidInFull ? t.members.colStatus : t.form.firstDue}
                </dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-100">
                  {paidInFull ? (
                    <span className="text-emerald-300">{t.form.alreadyPaid}</span>
                  ) : firstDue ? (
                    formatDate(firstDue, locale)
                  ) : (
                    "–"
                  )}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">{t.form.planLocked}</p>
          </div>
        </>
      )}

      <Field label={t.form.notes} error={e.notes}>
        <textarea name="notes" rows={3} defaultValue={member?.notes ?? ""} className="input resize-none" placeholder={t.form.notesPlaceholder} />
      </Field>

      {state.message && !state.ok && (
        <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {state.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-800 pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onDone} className="btn btn-secondary">
          {t.common.cancel}
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {editing ? t.form.save : t.form.create}
        </button>
      </div>
    </form>
  );
}

export function MemberDialog({
  member,
  today,
  open,
  onClose,
}: {
  member?: Member;
  today: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button type="button" aria-label={t.common.close} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-dialog-in relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">
              {member ? t.form.editTitle : t.form.newTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">
              {member ? t.form.editSubtitle : t.form.newSubtitle}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800" aria-label={t.common.close}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <MemberForm key={member?.id ?? "new"} member={member} today={today} onDone={onClose} />
      </div>
    </div>
  );
}

export function AddMemberButton({ today }: { today: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-primary">
        <Plus className="h-4 w-4" />
        {t.members.add}
      </button>
      <MemberDialog open={open} today={today} onClose={close} />
    </>
  );
}
