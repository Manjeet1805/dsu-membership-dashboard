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
import { CURRENCY } from "@/lib/format";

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

  useEffect(() => {
    if (state.ok) onDone();
  }, [state.ok, state.ts, onDone]);

  return (
    <form action={action} className="space-y-5">
      {member && <input type="hidden" name="id" value={member.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *" error={e.name} className="sm:col-span-2">
          <input name="name" defaultValue={member?.name} className="input" placeholder="Max Mustermann" required />
        </Field>
        <Field label="E-Mail *" error={e.email}>
          <input name="email" type="email" defaultValue={member?.email} className="input" placeholder="max@mail.com" required />
        </Field>
        <Field label="Telefon / WhatsApp" error={e.phone}>
          <input name="phone" type="tel" defaultValue={member?.phone ?? ""} className="input" placeholder="+49 …" />
        </Field>
        <Field label="Budget" error={e.budget}>
          <input name="budget" list="budget-options" defaultValue={member?.budget ?? ""} className="input" placeholder="$1000-$2500" />
          <datalist id="budget-options">
            {BUDGET_OPTIONS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>
        <Field label={`Betrag pro Zahlung (${CURRENCY})`} error={e.amount}>
          <input
            name="amount"
            inputMode="decimal"
            defaultValue={member?.amount ?? ""}
            className="input"
            placeholder="z. B. 497"
          />
        </Field>
      </div>

      <fieldset>
        <legend className="label">Zahlungsrhythmus *</legend>
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: "monthly", title: "Monatlich", sub: "alle 1 Monat" },
            { value: "semiannual", title: "Halbjährlich", sub: "alle 6 Monate" },
          ].map((o) => (
            <label key={o.value} className="cursor-pointer">
              <input
                type="radio"
                name="billing_interval"
                value={o.value}
                defaultChecked={(member?.billing_interval ?? "monthly") === o.value}
                className="peer sr-only"
              />
              <span className="block rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-3 transition peer-checked:border-teal-400/70 peer-checked:bg-teal-500/10 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-400/30">
                <span className="block text-sm font-medium text-slate-100">{o.title}</span>
                <span className="block text-xs text-slate-500">{o.sub}</span>
              </span>
            </label>
          ))}
        </div>
        {e.billing_interval && <p className="mt-1 text-xs text-rose-400">{e.billing_interval}</p>}
      </fieldset>

      {editing ? (
        <Field label="Nächste Fälligkeit *" error={e.next_due_date}>
          <input name="next_due_date" type="date" defaultValue={member?.next_due_date} className="input" required />
        </Field>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <Field label="Startdatum / Kaufdatum *" error={e.start_date}>
            <input name="start_date" type="date" defaultValue={today} className="input" required />
          </Field>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm text-slate-300">
            <input type="checkbox" name="first_paid" defaultChecked className="h-4 w-4 accent-teal-400" />
            Erste Zahlung schon erhalten
          </label>
        </div>
      )}

      <Field label="Notizen" error={e.notes}>
        <textarea name="notes" rows={3} defaultValue={member?.notes ?? ""} className="input resize-none" placeholder="z. B. gekauft über CopeCart, Closer: Logan" />
      </Field>

      {state.message && !state.ok && (
        <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {state.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-800 pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onDone} className="btn btn-secondary">
          Abbrechen
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {editing ? "Änderungen speichern" : "Mitglied anlegen"}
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
      <button type="button" aria-label="Schließen" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-dialog-in relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {member ? "Mitglied bearbeiten" : "Neues Mitglied"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">
              {member
                ? "Daten und nächste Fälligkeit anpassen."
                : "Nach dem Kauf eintragen – die Fälligkeiten werden automatisch berechnet."}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800" aria-label="Schließen">
            <X className="h-5 w-5" />
          </button>
        </div>
        <MemberForm key={member?.id ?? "new"} member={member} today={today} onDone={onClose} />
      </div>
    </div>
  );
}

export function AddMemberButton({ today, label = "Mitglied anlegen" }: { today: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-primary">
        <Plus className="h-4 w-4" />
        {label}
      </button>
      <MemberDialog open={open} today={today} onClose={close} />
    </>
  );
}
