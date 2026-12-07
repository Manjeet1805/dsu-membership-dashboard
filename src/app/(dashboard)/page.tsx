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
import { formatDate, relativeDays } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { IntervalBadge, PageHeader, SectionCard, StatCard } from "@/components/ui";
import { AddMemberButton } from "@/components/member-form-dialog";
import { PaymentDecision } from "@/components/action-buttons";

export default async function OverviewPage() {
  await requireSession();
  const o = await getOverview();

  return (
    <>
      <PageHeader
        title="Übersicht"
        description={`Stand ${formatDate(o.today)} – wer hat gezahlt, wer ist fällig, wer nicht.`}
        actions={<AddMemberButton today={o.today} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Aktive Mitglieder" value={o.activeCount} icon={UserCheck} tone="teal" />
        <StatCard
          label="Fällige Zahlungen"
          value={o.dueCount}
          hint="warten auf Bestätigung"
          icon={BellRing}
          tone="amber"
        />
        <StatCard
          label="Nicht bezahlt"
          value={o.unpaidCount}
          hint="Zahlung ausgeblieben"
          icon={TriangleAlert}
          tone="rose"
        />
        <StatCard
          label="Umsatz / Monat"
          value={formatMoney(Math.round(o.monthlyRevenue))}
          hint={`${formatMoney(o.paidThisMonth)} diesen Monat bestätigt`}
          icon={TrendingUp}
          tone="emerald"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard
          title="Jetzt fällig"
          action={
            <Link href="/faellig" className="flex items-center gap-1 text-xs text-teal-300 hover:text-teal-200">
              Alle ansehen <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {o.pending.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              Keine offenen Zahlungen – alles erledigt. ✓
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/70">
              {o.pending.map((p) => (
                <li key={p.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-100">{p.member?.name ?? "Unbekannt"}</p>
                    <p className="text-xs text-slate-500">
                      {formatMoney(p.amount)} · fällig {relativeDays(p.due_date, o.today)}
                    </p>
                  </div>
                  <PaymentDecision paymentId={p.id} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Nächste 14 Tage"
          action={<CalendarClock className="h-4 w-4 text-slate-500" />}
        >
          {o.upcoming.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              In den nächsten 14 Tagen ist keine Zahlung geplant.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/70">
              {o.upcoming.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-100">{m.name}</p>
                    <div className="mt-1"><IntervalBadge interval={m.billing_interval} /></div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums text-slate-200">{formatDate(m.next_due_date)}</p>
                    <p className="text-xs text-slate-500">{relativeDays(m.next_due_date, o.today)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {o.unpaid.length > 0 && (
        <div className="mt-6">
          <SectionCard
            title="Zahlung ausgeblieben"
            action={
              <Link href="/nicht-bezahlt" className="flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200">
                Alle ansehen <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            <ul className="divide-y divide-slate-800/70">
              {o.unpaid.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <Wallet className="h-4 w-4 shrink-0 text-rose-400" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-100">{p.member?.name}</p>
                      <p className="text-xs text-slate-500">{p.member?.email}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm tabular-nums text-slate-200">{formatMoney(p.amount)}</p>
                    <p className="text-xs text-rose-400">{relativeDays(p.due_date, o.today)} offen</p>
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
