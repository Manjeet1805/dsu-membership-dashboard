"use client";

import { useCallback, useMemo, useState } from "react";
import { Ban, Mail, Pencil, Phone, RotateCcw, Search, Trash2, Users } from "lucide-react";
import type { Member, MemberStatus } from "@/lib/types";
import { formatDate, relativeDays } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import { deleteMemberAction, setMemberCancelledAction } from "@/app/actions";
import { InstallmentProgress, ProgramBadge, StatusBadge } from "./ui";
import { ConfirmButton } from "./action-buttons";
import { MemberDialog } from "./member-form-dialog";

type Filter = "all" | MemberStatus;

function filters(t: Dictionary): { value: Filter; label: string }[] {
  return [
    { value: "all", label: t.members.filterAll },
    { value: "active", label: t.memberStatus.active },
    { value: "due", label: t.members.filterDue },
    { value: "unpaid", label: t.memberStatus.unpaid },
    { value: "completed", label: t.members.filterCompleted },
    { value: "cancelled", label: t.memberStatus.cancelled },
  ];
}

function DueText({
  member,
  today,
  t,
  locale,
}: {
  member: Member;
  today: string;
  t: Dictionary;
  locale: Locale;
}) {
  if (member.status === "cancelled" || member.status === "completed")
    return <span className="text-slate-500">–</span>;
  const overdue = member.next_due_date <= today;
  return (
    <div>
      <p className="text-slate-200 tabular-nums">{formatDate(member.next_due_date, locale)}</p>
      <p className={`text-xs ${overdue ? "text-amber-400" : "text-slate-500"}`}>
        {relativeDays(member.next_due_date, today, t)}
      </p>
    </div>
  );
}

function RowActions({ member, onEdit }: { member: Member; onEdit: () => void }) {
  const { t } = useI18n();
  const cancelled = member.status === "cancelled";
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <button type="button" onClick={onEdit} className="btn btn-sm btn-ghost" title={t.members.edit}>
        <Pencil className="h-3.5 w-3.5" />
        <span className="lg:sr-only">{t.members.edit}</span>
      </button>
      {cancelled ? (
        <ConfirmButton
          onConfirm={() => setMemberCancelledAction(member.id, false)}
          confirmLabel={t.members.confirmReactivate}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="lg:sr-only">{t.members.reactivate}</span>
        </ConfirmButton>
      ) : (
        <ConfirmButton
          onConfirm={() => setMemberCancelledAction(member.id, true)}
          confirmLabel={t.members.confirmCancel}
        >
          <Ban className="h-3.5 w-3.5" />
          <span className="lg:sr-only">{t.members.cancelMembership}</span>
        </ConfirmButton>
      )}
      <ConfirmButton
        onConfirm={() => deleteMemberAction(member.id)}
        confirmLabel={t.members.confirmDelete}
        className="btn btn-sm btn-ghost hover:text-rose-300!"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span className="lg:sr-only">{t.members.delete}</span>
      </ConfirmButton>
    </div>
  );
}

export function MembersTable({ members, today }: { members: Member[]; today: string }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Member | null>(null);
  const { t, locale } = useI18n();
  const close = useCallback(() => setEditing(null), []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: members.length };
    for (const m of members) c[m.status] = (c[m.status] ?? 0) + 1;
    return c;
  }, [members]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (filter !== "all" && m.status !== filter) return false;
      if (!q) return true;
      return [m.name, m.email, m.phone ?? "", m.budget ?? "", m.notes ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [members, query, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input pl-9"
            placeholder={t.members.search}
          />
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 md:pb-0">
          {filters(t).map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filter === f.value
                  ? "bg-teal-500/15 text-teal-200 ring-1 ring-inset ring-teal-400/30"
                  : "bg-slate-900 text-slate-400 ring-1 ring-inset ring-slate-800 hover:text-slate-200"
              }`}
            >
              {f.label}
              <span className="ml-1.5 tabular-nums text-slate-500">{counts[f.value] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <Users className="mb-3 h-6 w-6 text-slate-500" />
          <p className="text-sm text-slate-400">
            {members.length === 0 ? t.members.empty : t.members.noResults}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop-Tabelle */}
          <div className="card hidden overflow-hidden lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">{t.members.colMember}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colInterval}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colProgress}</th>
                  <th className="px-3 py-3 font-medium text-right">{t.members.colAmount}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colNext}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colStatus}</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((m) => (
                  <tr key={m.id} className="transition hover:bg-slate-800/30">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-100">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </td>
                    <td className="px-3 py-3.5"><ProgramBadge program={m.program} /></td>
                    <td className="px-3 py-3.5">
                      <InstallmentProgress
                        paid={m.installments_paid}
                        total={m.installments_total}
                        label={t.members.progress(m.installments_paid, m.installments_total)}
                      />
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-200">{formatMoney(m.amount, locale, m.currency)}</td>
                    <td className="px-3 py-3.5"><DueText member={m} today={today} t={t} locale={locale} /></td>
                    <td className="px-3 py-3.5"><StatusBadge status={m.status} t={t} /></td>
                    <td className="px-5 py-3.5"><RowActions member={m} onEdit={() => setEditing(m)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile-Karten */}
          <ul className="space-y-3 lg:hidden">
            {filtered.map((m) => (
              <li key={m.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-100">{m.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                      <Mail className="h-3 w-3 shrink-0" /> {m.email}
                    </p>
                    {m.phone && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="h-3 w-3 shrink-0" /> {m.phone}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={m.status} t={t} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.labelInterval}</dt>
                    <dd className="mt-1"><ProgramBadge program={m.program} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.labelAmount}</dt>
                    <dd className="mt-1 tabular-nums text-slate-200">{formatMoney(m.amount, locale, m.currency)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.labelNext}</dt>
                    <dd className="mt-1"><DueText member={m} today={today} t={t} locale={locale} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.colProgress}</dt>
                    <dd className="mt-1">
                      <InstallmentProgress
                        paid={m.installments_paid}
                        total={m.installments_total}
                        label={t.members.progress(m.installments_paid, m.installments_total)}
                      />
                    </dd>
                  </div>
                </dl>
                {m.notes && <p className="mt-3 rounded-lg bg-slate-950/60 px-3 py-2 text-xs text-slate-400">{m.notes}</p>}
                <div className="mt-3 border-t border-slate-800 pt-3">
                  <RowActions member={m} onEdit={() => setEditing(m)} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <MemberDialog open={editing !== null} member={editing ?? undefined} today={today} onClose={close} />
    </div>
  );
}
