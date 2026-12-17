import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { BellRing, Mail, Phone } from "lucide-react";
import { getPendingPayments } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { formatDate, relativeDays, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { EmptyState, PageHeader, PlanBadge } from "@/components/ui";
import { PaymentDecision, RunCheckButton } from "@/components/action-buttons";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.meta.due} · DSU Membership` };
}

export default async function DuePage() {
  await requireSession();
  const [payments, { t, locale }] = await Promise.all([getPendingPayments(), getI18n()]);
  const today = todayISO();

  return (
    <>
      <PageHeader
        title={t.due.title}
        description={t.due.description}
        actions={<RunCheckButton />}
      />

      {payments.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title={t.due.emptyTitle}
          text={t.due.emptyText}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {payments.map((p) => (
            <li key={p.id} className="card relative overflow-hidden p-5">
              <span className="absolute inset-y-0 left-0 w-1 bg-amber-400/80" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-slate-50">{p.member?.name ?? t.common.unknown}</p>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-400">
                    <Mail className="h-3 w-3 shrink-0" /> {p.member?.email}
                  </p>
                  {p.member?.phone && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                      <Phone className="h-3 w-3 shrink-0" /> {p.member.phone}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-semibold tabular-nums text-slate-50">{formatMoney(p.amount, locale, p.currency)}</p>
                  {p.member && <PlanBadge program={p.member.program} membership={p.member.membership} t={t} />}
                  {p.member && p.installment_no && (
                    <p className="mt-1 text-xs text-slate-400">
                      {p.member.installments_total === null
                        ? t.due.payment(p.installment_no)
                        : t.due.installment(p.installment_no, p.member.installments_total)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-400">
                  {t.due.dueOn} <span className="tabular-nums text-slate-200">{formatDate(p.due_date, locale)}</span>{" "}
                  <span className="text-amber-400">({relativeDays(p.due_date, today, t)})</span>
                </p>
                <PaymentDecision paymentId={p.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
