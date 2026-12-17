import type { ComponentType, ReactNode } from "react";
import type { MemberStatus, PaymentStatus } from "@/lib/types";
import { PROGRAMS, type MembershipId, type ProgramId } from "@/lib/programs";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type IconType = ComponentType<{ className?: string }>;

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const tones = {
  teal: "bg-teal-500/10 text-teal-300 ring-teal-400/25",
  amber: "bg-amber-500/10 text-amber-300 ring-amber-400/25",
  rose: "bg-rose-500/10 text-rose-300 ring-rose-400/25",
  emerald: "bg-emerald-500/10 text-emerald-300 ring-emerald-400/25",
  slate: "bg-slate-500/10 text-slate-300 ring-slate-400/20",
  violet: "bg-violet-500/10 text-violet-300 ring-violet-400/25",
} as const;

export type Tone = keyof typeof tones;

export function Badge({ tone = "slate", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

const statusTone: Record<MemberStatus, Tone> = {
  active: "emerald",
  due: "amber",
  unpaid: "rose",
  completed: "teal",
  cancelled: "slate",
};

export function StatusBadge({ status, t }: { status: MemberStatus; t: Dictionary }) {
  return (
    <Badge tone={statusTone[status]}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {t.memberStatus[status]}
    </Badge>
  );
}

const paymentTone: Record<PaymentStatus, Tone> = {
  pending: "amber",
  paid: "emerald",
  unpaid: "rose",
};

export function PaymentStatusBadge({ status, t }: { status: PaymentStatus; t: Dictionary }) {
  return <Badge tone={paymentTone[status]}>{t.paymentStatus[status]}</Badge>;
}

export function ProgramBadge({ program }: { program: ProgramId }) {
  const style =
    program === "gold"
      ? "bg-amber-400/10 text-amber-200 ring-amber-300/30"
      : "bg-slate-200/10 text-slate-100 ring-slate-200/30";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${program === "gold" ? "bg-amber-300" : "bg-slate-200"}`} />
      {PROGRAMS[program]?.name ?? program}
    </span>
  );
}

/** Renewal-Membership, sonst ursprüngliches Programm */
export function PlanBadge({
  program,
  membership,
  t,
}: {
  program: ProgramId;
  membership: MembershipId | null;
  t: Dictionary;
}) {
  if (!membership) return <ProgramBadge program={program} />;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-300 ring-1 ring-inset ring-violet-400/25">
      <span className="h-1.5 w-1.5 rounded-full bg-violet-300" />
      {t.membership[membership].short}
    </span>
  );
}

export function VipBadge() {
  return (
    <span className="inline-flex items-center rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-inset ring-amber-300/30">
      VIP
    </span>
  );
}

/** Raten-Fortschritt – bei laufender Membership nur die Anzahl Zahlungen */
export function PaymentProgress({
  paid,
  total,
  t,
}: {
  paid: number;
  total: number | null;
  t: Dictionary;
}) {
  if (total === null) {
    return (
      <div className="min-w-24">
        <p className="text-xs tabular-nums text-slate-300">{t.members.ongoing(paid)}</p>
      </div>
    );
  }
  return <InstallmentProgress paid={paid} total={total} label={t.members.progress(paid, total)} />;
}

/** Fortschrittsbalken für bezahlte Raten */
export function InstallmentProgress({
  paid,
  total,
  label,
}: {
  paid: number;
  total: number;
  label: string;
}) {
  return (
    <div className="min-w-24">
      <div className="flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full ${i < paid ? "bg-emerald-400" : "bg-slate-700"}`}
          />
        ))}
      </div>
      <p className="mt-1 text-xs tabular-nums text-slate-400">{label}</p>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "teal",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: IconType;
  tone?: Tone;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-slate-400">{label}</p>
        <span className={`rounded-xl p-2 ring-1 ring-inset ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-50 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: IconType;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 rounded-2xl bg-slate-800/70 p-3 text-slate-400">
        <Icon className="h-6 w-6" />
      </span>
      <p className="font-medium text-slate-200">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-200">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
