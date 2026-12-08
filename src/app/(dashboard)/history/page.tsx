import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { History } from "lucide-react";
import { getPaymentHistory } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { EmptyState, PageHeader, PaymentStatusBadge } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.meta.history} · DSU Membership` };
}

export default async function HistoryPage() {
  await requireSession();
  const [payments, { t, locale }] = await Promise.all([getPaymentHistory(), getI18n()]);

  return (
    <>
      <PageHeader
        title={t.history.title}
        description={t.history.description}
      />

      {payments.length === 0 ? (
        <EmptyState icon={History} title={t.history.emptyTitle} text={t.history.emptyText} />
      ) : (
        <>
          <div className="card hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">{t.history.colMember}</th>
                  <th className="px-3 py-3 font-medium">{t.history.colDue}</th>
                  <th className="px-3 py-3 font-medium text-right">{t.history.colAmount}</th>
                  <th className="px-3 py-3 font-medium">{t.history.colResult}</th>
                  <th className="px-5 py-3 font-medium">{t.history.colRecorded}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-100">{p.member?.name ?? t.common.deleted}</p>
                      <p className="text-xs text-slate-500">{p.member?.email}</p>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-slate-300">{formatDate(p.due_date, locale)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-200">{formatMoney(p.amount, locale, p.currency)}</td>
                    <td className="px-3 py-3"><PaymentStatusBadge status={p.status} t={t} /></td>
                    <td className="px-5 py-3 tabular-nums text-slate-400">{formatDateTime(p.resolved_at, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden">
            {payments.map((p) => (
              <li key={p.id} className="card flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-100">{p.member?.name ?? t.common.deleted}</p>
                  <p className="text-xs text-slate-500">{t.history.dueShort(formatDate(p.due_date, locale))}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <p className="text-sm tabular-nums text-slate-200">{formatMoney(p.amount, locale, p.currency)}</p>
                  <PaymentStatusBadge status={p.status} t={t} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
