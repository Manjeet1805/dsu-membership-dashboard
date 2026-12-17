import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { Ban, CircleCheck, Mail, Phone } from "lucide-react";
import { getUnpaidPayments } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { daysBetween, formatDate, todayISO } from "@/lib/dates";
import { formatMoney, formatMoneyMulti } from "@/lib/format";
import { EmptyState, PageHeader, PlanBadge } from "@/components/ui";
import { ConfirmButton, LatePaidButton } from "@/components/action-buttons";
import { setMemberCancelledAction } from "@/app/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.meta.unpaid} · DSU Membership` };
}

export default async function UnpaidPage() {
  await requireSession();
  const [payments, { t, locale }] = await Promise.all([getUnpaidPayments(), getI18n()]);
  const today = todayISO();
  const total: Record<string, number> = {};
  for (const p of payments) total[p.currency] = (total[p.currency] ?? 0) + (p.amount ?? 0);

  return (
    <>
      <PageHeader
        title={t.unpaid.title}
        description={
          payments.length > 0
            ? t.unpaid.description(payments.length, formatMoneyMulti(total, locale))
            : t.unpaid.descriptionEmpty
        }
      />

      {payments.length === 0 ? (
        <EmptyState icon={CircleCheck} title={t.unpaid.emptyTitle} text={t.unpaid.emptyText} />
      ) : (
        <ul className="space-y-3">
          {payments.map((p) => {
            const overdue = daysBetween(p.due_date, today);
            const memberId = p.member?.id;
            return (
              <li key={p.id} className="card relative overflow-hidden p-5">
                <span className="absolute inset-y-0 left-0 w-1 bg-rose-500/80" />
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-base font-semibold text-slate-50">{p.member?.name}</p>
                      {p.member && <PlanBadge program={p.member.program} membership={p.member.membership} t={t} />}
                      {p.member && p.installment_no && (
                        <span className="text-xs text-slate-400">
                          {p.member.installments_total === null
                        ? t.due.payment(p.installment_no)
                        : t.due.installment(p.installment_no, p.member.installments_total)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-400">
                      <span className="flex items-center gap-1.5"><Mail className="h-3 w-3" /> {p.member?.email}</span>
                      {p.member?.phone && (
                        <span className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {p.member.phone}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-6 md:text-right">
                    <div>
                      <p className="text-lg font-semibold tabular-nums text-slate-50">{formatMoney(p.amount, locale, p.currency)}</p>
                      <p className="text-xs text-slate-500">{t.unpaid.dueShort(formatDate(p.due_date, locale))}</p>
                    </div>
                    <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-center ring-1 ring-inset ring-rose-400/20">
                      <p className="text-lg font-semibold tabular-nums text-rose-300">{Math.max(overdue, 0)}</p>
                      <p className="text-[10px] uppercase tracking-wide text-rose-400/80">{t.unpaid.daysOpen}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
                  <LatePaidButton paymentId={p.id} />
                  {memberId && (
                    <ConfirmButton
                      onConfirm={setMemberCancelledAction.bind(null, memberId, true)}
                      confirmLabel={t.unpaid.confirmCancel}
                      className="btn btn-sm btn-secondary"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      {t.unpaid.cancel}
                    </ConfirmButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
