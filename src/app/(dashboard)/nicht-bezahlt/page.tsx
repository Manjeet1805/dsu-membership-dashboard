import type { Metadata } from "next";
import { Ban, CircleCheck, Mail, Phone } from "lucide-react";
import { getUnpaidPayments } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { daysBetween, formatDate, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { EmptyState, IntervalBadge, PageHeader } from "@/components/ui";
import { ConfirmButton, LatePaidButton } from "@/components/action-buttons";
import { setMemberCancelledAction } from "@/app/actions";

export const metadata: Metadata = { title: "Nicht bezahlt · DSU Membership" };

export default async function UnpaidPage() {
  await requireSession();
  const [payments, today] = [await getUnpaidPayments(), todayISO()];
  const total = payments.reduce((s, p) => s + (p.amount ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Nicht bezahlt"
        description={
          payments.length > 0
            ? `${payments.length} Mitglied${payments.length === 1 ? "" : "er"} mit ausgebliebener Zahlung · ${formatMoney(total)} offen`
            : "Mitglieder, deren Zahlung trotz Fälligkeit nicht angekommen ist."
        }
      />

      {payments.length === 0 ? (
        <EmptyState icon={CircleCheck} title="Alle haben gezahlt" text="Hier ist aktuell niemand mit ausgebliebener Zahlung." />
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
                      <p className="truncate text-base font-semibold text-white">{p.member?.name}</p>
                      {p.member && <IntervalBadge interval={p.member.billing_interval} />}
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
                      <p className="text-lg font-semibold tabular-nums text-white">{formatMoney(p.amount)}</p>
                      <p className="text-xs text-slate-500">fällig {formatDate(p.due_date)}</p>
                    </div>
                    <div className="rounded-xl bg-rose-500/10 px-3 py-2 text-center ring-1 ring-inset ring-rose-400/20">
                      <p className="text-lg font-semibold tabular-nums text-rose-300">{Math.max(overdue, 0)}</p>
                      <p className="text-[10px] uppercase tracking-wide text-rose-400/80">Tage offen</p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
                  <LatePaidButton paymentId={p.id} />
                  {memberId && (
                    <ConfirmButton
                      onConfirm={setMemberCancelledAction.bind(null, memberId, true)}
                      confirmLabel="Mitgliedschaft beenden"
                      className="btn btn-sm btn-secondary"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Kündigen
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
