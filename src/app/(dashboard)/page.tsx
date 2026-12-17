import Link from "next/link";
import {
  BellRing,
  CalendarClock,
  ChevronRight,
  TrendingUp,
  TriangleAlert,
  UserCheck,
  Wallet,
} from "lucide-react";
import { getOverview } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { getI18n } from "@/lib/i18n/server";
import { daysBetween, formatDate, relativeDays } from "@/lib/dates";
import { formatMoney, formatMoneyMulti } from "@/lib/format";
import { PageHeader, PlanBadge, SectionCard, StatCard, VipBadge } from "@/components/ui";
import { isVip } from "@/lib/programs";
import { AddMemberButton } from "@/components/member-form-dialog";
import { PaymentDecision } from "@/components/action-buttons";

export default async function OverviewPage() {
  await requireSession();
  const [o, { t, locale }] = await Promise.all([getOverview(), getI18n()]);

  return (
    <>
      <PageHeader
        title={t.overview.title}
        description={t.overview.description(formatDate(o.today, locale))}
        actions={<AddMemberButton today={o.today} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={t.overview.activeMembers} value={o.activeCount} icon={UserCheck} tone="teal" />
        <StatCard
          label={t.overview.duePayments}
          value={o.dueCount}
          hint={t.overview.dueHint}
          icon={BellRing}
          tone="amber"
        />
        <StatCard
          label={t.overview.unpaid}
          value={o.unpaidCount}
          hint={t.overview.unpaidHint}
          icon={TriangleAlert}
          tone="rose"
        />
        <StatCard
          label={t.overview.revenue}
          value={<span className="text-2xl">{formatMoneyMulti(o.monthlyRevenue, locale)}</span>}
          hint={t.overview.revenueHint(formatMoneyMulti(o.paidThisMonth, locale))}
          icon={TrendingUp}
          tone="emerald"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard
          title={t.overview.dueNow}
          action={
            <Link href="/due" className="flex items-center gap-1 text-xs text-teal-300 hover:text-teal-200">
              {t.common.viewAll} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {o.pending.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              {t.overview.noneDue}
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/70">
              {o.pending.map((p) => (
                <li key={p.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{p.member?.name ?? t.common.unknown}</p>
                    <p className="text-xs text-slate-500">
                      {formatMoney(p.amount, locale, p.currency)} · {t.overview.dueRel(relativeDays(p.due_date, o.today, t))}
                    </p>
                  </div>
                  <PaymentDecision paymentId={p.id} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title={t.overview.next14}
          action={<CalendarClock className="h-4 w-4 text-slate-500" />}
        >
          {o.upcoming.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              {t.overview.noneUpcoming}
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/70">
              {o.upcoming.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{m.name}</p>
                    <div className="mt-1"><PlanBadge program={m.program} membership={m.membership} t={t} /></div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums text-slate-200">{formatDate(m.next_due_date, locale)}</p>
                    <p className="text-xs text-slate-500">{relativeDays(m.next_due_date, o.today, t)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {o.topCustomers.length > 0 && (
        <div className="mt-6">
          <SectionCard
            title={t.overview.topCustomers}
            action={
              <Link href="/members" className="flex items-center gap-1 text-xs text-teal-300 hover:text-teal-200">
                {t.common.viewAll} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-slate-800/70">
                {o.topCustomers.map((m, i) => (
                  <tr key={m.id} className="transition hover:bg-slate-800/30">
                    <td className="w-10 py-3.5 pl-5 text-xs font-semibold tabular-nums text-slate-500">{i + 1}</td>
                    <td className="px-3 py-3.5">
                      <p className="font-medium text-slate-100">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </td>
                    <td className="hidden px-3 py-3.5 sm:table-cell">
                      <PlanBadge program={m.program} membership={m.membership} t={t} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <span className="font-medium tabular-nums text-slate-100">
                          {formatMoney(m.total_paid, locale, m.currency)}
                        </span>
                        {isVip(m.total_paid) && <VipBadge />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SectionCard>
        </div>
      )}

      {o.unpaid.length > 0 && (
        <div className="mt-6">
          <SectionCard
            title={t.overview.missed}
            action={
              <Link href="/unpaid" className="flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200">
                {t.common.viewAll} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            <ul className="divide-y divide-slate-800/70">
              {o.unpaid.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <Wallet className="h-4 w-4 shrink-0 text-rose-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{p.member?.name}</p>
                      <p className="text-xs text-slate-500">{p.member?.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums text-slate-200">{formatMoney(p.amount, locale, p.currency)}</p>
                    <p className="text-xs text-rose-400">{t.overview.daysOverdue(Math.max(daysBetween(p.due_date, o.today), 0))}</p>
                  </div>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}
    </>
  );
}
