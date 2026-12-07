import type { Metadata } from "next";
import { BellRing, Mail, Phone } from "lucide-react";
import { getPendingPayments } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { formatDate, relativeDays, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { EmptyState, IntervalBadge, PageHeader } from "@/components/ui";
import { PaymentDecision, RunCheckButton } from "@/components/action-buttons";

export const metadata: Metadata = { title: "Fällige Zahlungen · DSU Membership" };

export default async function DuePage() {
  await requireSession();
  const [payments, today] = [await getPendingPayments(), todayISO()];

  return (
    <>
      <PageHeader
        title="Fällige Zahlungen"
        description="Jeden Morgen prüft das System automatisch, wer zahlen muss. Bestätige hier, ob das Geld angekommen ist."
        actions={<RunCheckButton />}
      />

      {payments.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="Keine fälligen Zahlungen"
          text="Sobald bei einem Mitglied der Zahlungstag erreicht ist, taucht es hier auf."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {payments.map((p) => (
            <li key={p.id} className="card relative overflow-hidden p-5">
              <span className="absolute inset-y-0 left-0 w-1 bg-amber-400/80" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-white">{p.member?.name ?? "Unbekannt"}</p>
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
                  <p className="text-lg font-semibold tabular-nums text-white">{formatMoney(p.amount)}</p>
                  {p.member && <IntervalBadge interval={p.member.billing_interval} />}
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-400">
                  Fällig am <span className="tabular-nums text-slate-200">{formatDate(p.due_date)}</span>{" "}
                  <span className="text-amber-400">({relativeDays(p.due_date, today)})</span>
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
