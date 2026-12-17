"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ArrowUpDown,
  Ban,
  Mail,
  Pencil,
  Phone,
  RefreshCcw,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import type { Member, MemberStatus } from "@/lib/types";
import { formatDate, relativeDays } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { isVip } from "@/lib/programs";
import { useI18n } from "@/lib/i18n/client";
import type { Dictionary, Locale } from "@/lib/i18n/dictionaries";
import { deleteMemberAction, setMemberCancelledAction } from "@/app/actions";
import { PaymentProgress, PlanBadge, StatusBadge, VipBadge } from "./ui";
import { ConfirmButton } from "./action-buttons";
import { MemberDialog } from "./member-form-dialog";
import { RenewDialog } from "./renew-dialog";

type Filter = "all" | MemberStatus | "vip" | "membership";
type Sort = "next" | "value" | "name";

function filters(t: Dictionary): { value: Filter; label: string }[] {
  return [
    { value: "all", label: t.members.filterAll },
    { value: "active", label: t.memberStatus.active },
    { value: "due", label: t.members.filterDue },
    { value: "unpaid", label: t.memberStatus.unpaid },
    { value: "completed", label: t.members.filterCompleted },
    { value: "membership", label: t.members.filterMembership },
    { value: "vip", label: t.members.filterVip },
    { value: "cancelled", label: t.memberStatus.cancelled },
  ];
}

function matches(m: Member, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "vip") return isVip(m.total_paid);
  if (filter === "membership") return m.membership !== null;
  return m.status === filter;
}

/** "pro Rate", "pro Monat", "pro 6 Monate" oder "einmalig" */
function perLabel(m: Member, t: Dictionary): string {
  if (m.membership === "monthly") return t.members.per.month;
  if (m.membership === "semiannual") return t.members.per.sixMonths;
  if (m.installments_total === 1) return t.members.per.once;
  return t.members.per.installment;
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

function PlanCell({ m, t, locale }: { m: Member; t: Dictionary; locale: Locale }) {
  return (
    <div>
      <PlanBadge program={m.program} membership={m.membership} t={t} />
      <p className="mt-1 text-xs tabular-nums text-slate-500">
        {formatMoney(m.amount, locale, m.currency)} {perLabel(m, t)}
      </p>
    </div>
  );
}

function TotalPaid({ m, locale }: { m: Member; locale: Locale }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="font-medium tabular-nums text-slate-100">
        {formatMoney(m.total_paid, locale, m.currency)}
      </span>
      {isVip(m.total_paid) && <VipBadge />}
    </div>
  );
}

function RowActions({
  member,
  onEdit,
  onRenew,
}: {
  member: Member;
  onEdit: () => void;
  onRenew: () => void;
}) {
  const { t } = useI18n();
  const cancelled = member.status === "cancelled";
  const canRenew = member.status === "completed" || cancelled;
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {canRenew && (
        <button type="button" onClick={onRenew} className="btn btn-sm btn-success" title={t.members.renew}>
          <RefreshCcw className="h-3.5 w-3.5" />
          {t.members.renew}
        </button>
      )}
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
        member.status !== "completed" && (
          <ConfirmButton
            onConfirm={() => setMemberCancelledAction(member.id, true)}
            confirmLabel={t.members.confirmCancel}
          >
            <Ban className="h-3.5 w-3.5" />
            <span className="lg:sr-only">{t.members.cancelMembership}</span>
          </ConfirmButton>
        )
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
  const [sort, setSort] = useState<Sort>("next");
  const [editing, setEditing] = useState<Member | null>(null);
  const [renewing, setRenewing] = useState<Member | null>(null);
  const { t, locale } = useI18n();
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeRenew = useCallback(() => setRenewing(null), []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of filters(t)) c[f.value] = members.filter((m) => matches(m, f.value)).length;
    return c;
  }, [members, t]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = members.filter((m) => {
      if (!matches(m, filter)) return false;
      if (!q) return true;
      return [m.name, m.email, m.phone ?? "", m.budget ?? "", m.notes ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...list];
    if (sort === "value") sorted.sort((a, b) => b.total_paid - a.total_paid);
    else if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else sorted.sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));
    return sorted;
  }, [members, query, filter, sort]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input pl-9"
              placeholder={t.members.search}
            />
          </div>
          <label className="relative flex items-center sm:ml-auto">
            <span className="sr-only">{t.members.sortLabel}</span>
            <ArrowUpDown className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="input appearance-none pl-9 pr-8 sm:w-64"
            >
              <option value="next">{t.members.sortNext}</option>
              <option value="value">{t.members.sortValue}</option>
              <option value="name">{t.members.sortName}</option>
            </select>
          </label>
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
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

      {visible.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <Users className="mb-3 h-6 w-6 text-slate-500" />
          <p className="text-sm text-slate-400">
            {members.length === 0 ? t.members.empty : t.members.noResults}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop-Tabelle */}
          <div className="card hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">{t.members.colMember}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colInterval}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colProgress}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colTotalPaid}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colNext}</th>
                  <th className="px-3 py-3 font-medium">{t.members.colStatus}</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visible.map((m) => (
                  <tr key={m.id} className="transition hover:bg-slate-800/30">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-100">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </td>
                    <td className="px-3 py-3.5"><PlanCell m={m} t={t} locale={locale} /></td>
                    <td className="px-3 py-3.5">
                      <PaymentProgress paid={m.installments_paid} total={m.installments_total} t={t} />
                    </td>
                    <td className="px-3 py-3.5"><TotalPaid m={m} locale={locale} /></td>
                    <td className="px-3 py-3.5"><DueText member={m} today={today} t={t} locale={locale} /></td>
                    <td className="px-3 py-3.5"><StatusBadge status={m.status} t={t} /></td>
                    <td className="px-5 py-3.5">
                      <RowActions member={m} onEdit={() => setEditing(m)} onRenew={() => setRenewing(m)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile-Karten */}
          <ul className="space-y-3 lg:hidden">
            {visible.map((m) => (
              <li key={m.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate font-medium text-slate-100">
                      {m.name} {isVip(m.total_paid) && <VipBadge />}
                    </p>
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
                    <dd className="mt-1"><PlanCell m={m} t={t} locale={locale} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.colTotalPaid}</dt>
                    <dd className="mt-1 tabular-nums text-slate-100">
                      {formatMoney(m.total_paid, locale, m.currency)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.labelNext}</dt>
                    <dd className="mt-1"><DueText member={m} today={today} t={t} locale={locale} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.members.colProgress}</dt>
                    <dd className="mt-1">
                      <PaymentProgress paid={m.installments_paid} total={m.installments_total} t={t} />
                    </dd>
                  </div>
                </dl>
                {m.notes && <p className="mt-3 rounded-lg bg-slate-950/60 px-3 py-2 text-xs text-slate-400">{m.notes}</p>}
                <div className="mt-3 border-t border-slate-800 pt-3">
                  <RowActions member={m} onEdit={() => setEditing(m)} onRenew={() => setRenewing(m)} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <MemberDialog open={editing !== null} member={editing ?? undefined} today={today} onClose={closeEdit} />
      <RenewDialog member={renewing} today={today} onClose={closeRenew} />
    </div>
  );
}
