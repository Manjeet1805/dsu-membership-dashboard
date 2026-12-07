import type { Metadata } from "next";
import { History } from "lucide-react";
import { getPaymentHistory } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { EmptyState, PageHeader, PaymentStatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Zahlungshistorie · DSU Membership" };

export default async function HistoryPage() {
  await requireSession();
  const payments = await getPaymentHistory();

  return (
    <>
      <PageHeader
        title="Zahlungshistorie"
        description="Jede bestätigte oder ausgebliebene Zahlung – die letzten 200 Einträge."
      />

      {payments.length === 0 ? (
        <EmptyState icon={History} title="Noch keine Einträge" text="Sobald Zahlungen bestätigt werden, erscheinen sie hier." />
      ) : (
        <>
          <div className="card hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Mitglied</th>
                  <th className="px-3 py-3 font-medium">Fällig am</th>
                  <th className="px-3 py-3 font-medium text-right">Betrag</th>
                  <th className="px-3 py-3 font-medium">Ergebnis</th>
                  <th className="px-5 py-3 font-medium">Eingetragen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-100">{p.member?.name ?? "Gelöscht"}</p>
                      <p className="text-xs text-slate-500">{p.member?.email}</p>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-slate-300">{formatDate(p.due_date)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-200">{formatMoney(p.amount)}</td>
                    <td className="px-3 py-3"><PaymentStatusBadge status={p.status} /></td>
                    <td className="px-5 py-3 tabular-nums text-slate-400">{formatDateTime(p.resolved_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden">
            {payments.map((p) => (
              <li key={p.id} className="card flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-100">{p.member?.name ?? "Gelöscht"}</p>
                  <p className="text-xs text-slate-500">fällig {formatDate(p.due_date)}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <p className="text-sm tabular-nums text-slate-200">{formatMoney(p.amount)}</p>
                  <PaymentStatusBadge status={p.status} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
