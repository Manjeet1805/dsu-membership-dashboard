"use client";

import { useActionState, useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import { renewMemberAction, type FormState } from "@/app/actions";
import { useI18n } from "@/lib/i18n/client";
import { dayOfMonth, formatDate, nextDueDate } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { MEMBERSHIP_IDS, MEMBERSHIPS, type MembershipId } from "@/lib/programs";
import type { Member } from "@/lib/types";

function RenewForm({ member, today, onDone }: { member: Member; today: string; onDone: () => void }) {
  const { t, locale } = useI18n();
  const [state, action, pending] = useActionState<FormState, FormData>(renewMemberAction, { ok: false });
  const [plan, setPlan] = useState<MembershipId>("monthly");
  const [startDate, setStartDate] = useState(today);
  const [firstPaid, setFirstPaid] = useState(true);
  const e = state.errors ?? {};
  const p = MEMBERSHIPS[plan];
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(startDate);
  const nextDue = validDate
    ? firstPaid
      ? nextDueDate(startDate, p.interval, dayOfMonth(startDate))
      : startDate
    : null;

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, state.ts, onDone]);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="member_id" value={member.id} />

      <fieldset>
        <legend className="label">{t.renew.plan}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {MEMBERSHIP_IDS.map((id) => {
            const m = MEMBERSHIPS[id];
            const selected = plan === id;
            return (
              <label key={id} className="cursor-pointer">
                <input
                  type="radio"
                  name="membership"
                  value={id}
                  checked={selected}
                  onChange={() => setPlan(id)}
                  className="peer sr-only"
                />
                <span
                  className={`block rounded-xl border bg-slate-950/60 px-4 py-3 transition peer-focus-visible:ring-2 peer-focus-visible:ring-teal-400/30 ${
                    selected ? "border-violet-400/60 bg-violet-500/10" : "border-slate-700 hover:border-slate-600"
                  }`}
                >
                  <span className="block text-sm font-semibold text-slate-100">{t.membership[id].name}</span>
                  <span className="block text-xs text-slate-400">
                    {t.membership[id].sub(formatMoney(m.amount, locale, m.currency))}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {e.membership && <p className="mt-1 text-xs text-rose-400">{e.membership}</p>}
      </fieldset>

      <label className="block">
        <span className="label">{t.renew.startDate}</span>
        <input
          name="start_date"
          type="date"
          value={startDate}
          onChange={(ev) => setStartDate(ev.target.value)}
          className="input"
          required
        />
        {e.start_date && <span className="mt-1 block text-xs text-rose-400">{e.start_date}</span>}
      </label>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-200">
        <input
          type="checkbox"
          name="first_paid"
          checked={firstPaid}
          onChange={(ev) => setFirstPaid(ev.target.checked)}
          className="mt-0.5 h-4 w-4 accent-teal-500"
        />
        <span>
          {t.renew.firstPaid}
          <span className="block text-xs text-slate-500">{t.renew.firstPaidHint}</span>
        </span>
      </label>

      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-400">{t.renew.nextDue}</span>
          <span className="font-medium tabular-nums text-slate-100">
            {nextDue ? formatDate(nextDue, locale) : "–"}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {t.renew.history(formatMoney(member.total_paid, locale, member.currency))}
        </p>
      </div>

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
          {t.renew.submit}
        </button>
      </div>
    </form>
  );
}

export function RenewDialog({
  member,
  today,
  onClose,
}: {
  member: Member | null;
  today: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    if (!member) return;
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [member, onClose]);

  if (!member) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button type="button" aria-label={t.common.close} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-dialog-in relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">{t.renew.title}</h2>
            <p className="mt-0.5 text-sm text-slate-400">{t.renew.subtitle(member.name)}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800" aria-label={t.common.close}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <RenewForm key={member.id} member={member} today={today} onDone={onClose} />
      </div>
    </div>
  );
}
