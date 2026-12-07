"use client";

import { useCallback, useMemo, useState } from "react";
import { Ban, Mail, Pencil, Phone, RotateCcw, Search, Trash2, Users } from "lucide-react";
import type { Member, MemberStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/types";
import { formatDate, relativeDays } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { deleteMemberAction, setMemberCancelledAction } from "@/app/actions";
import { IntervalBadge, StatusBadge } from "./ui";
import { ConfirmButton } from "./action-buttons";
import { MemberDialog } from "./member-form-dialog";

type Filter = "all" | MemberStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Alle" },
  { value: "active", label: STATUS_LABEL.active },
  { value: "due", label: "Fällig" },
  { value: "unpaid", label: STATUS_LABEL.unpaid },
  { value: "cancelled", label: STATUS_LABEL.cancelled },
];

function DueText({ member, today }: { member: Member; today: string }) {
  if (member.status === "cancelled") return <span className="text-slate-500">–</span>;
  const overdue = member.next_due_date <= today;
  return (
    <div>
      <p className="text-slate-200 tabular-nums">{formatDate(member.next_due_date)}</p>
      <p className={`text-xs ${overdue ? "text-amber-400" : "text-slate-500"}`}>
        {relativeDays(member.next_due_date, today)}
      </p>
    </div>
  );
}

function RowActions({ member, onEdit }: { member: Member; onEdit: () => void }) {
  const cancelled = member.status === "cancelled";
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <button type="button" onClick={onEdit} className="btn btn-sm btn-ghost" title="Bearbeiten">
        <Pencil className="h-3.5 w-3.5" />
        <span className="lg:sr-only">Bearbeiten</span>
      </button>
      {cancelled ? (
        <ConfirmButton
          onConfirm={() => setMemberCancelledAction(member.id, false)}
          confirmLabel="Reaktivieren"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="lg:sr-only">Reaktivieren</span>
        </ConfirmButton>
      ) : (
        <ConfirmButton
          onConfirm={() => setMemberCancelledAction(member.id, true)}
          confirmLabel="Kündigen"
        >
          <Ban className="h-3.5 w-3.5" />
          <span className="lg:sr-only">Kündigen</span>
        </ConfirmButton>
      )}
      <ConfirmButton
        onConfirm={() => deleteMemberAction(member.id)}
        confirmLabel="Endgültig löschen"
        className="btn btn-sm btn-ghost hover:text-rose-300!"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span className="lg:sr-only">Löschen</span>
      </ConfirmButton>
    </div>
  );
}

export function MembersTable({ members, today }: { members: Member[]; today: string }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Member | null>(null);
  const close = useCallback(() => setEditing(null), []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: members.length };
    for (const m of members) c[m.status] = (c[m.status] ?? 0) + 1;
    return c;
  }, [members]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (filter !== "all" && m.status !== filter) return false;
      if (!q) return true;
      return [m.name, m.email, m.phone ?? "", m.budget ?? "", m.notes ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [members, query, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input pl-9"
            placeholder="Name, E-Mail, Notiz suchen …"
          />
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 md:pb-0">
          {FILTERS.map((f) => (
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

      {filtered.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <Users className="mb-3 h-6 w-6 text-slate-500" />
          <p className="text-sm text-slate-400">
            {members.length === 0 ? "Noch keine Mitglieder eingetragen." : "Keine Treffer für diese Auswahl."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop-Tabelle */}
          <div className="card hidden overflow-hidden lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Mitglied</th>
                  <th className="px-3 py-3 font-medium">Budget</th>
                  <th className="px-3 py-3 font-medium">Rhythmus</th>
                  <th className="px-3 py-3 font-medium text-right">Betrag</th>
                  <th className="px-3 py-3 font-medium">Nächste Zahlung</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((m) => (
                  <tr key={m.id} className="transition hover:bg-slate-800/30">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-100">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </td>
                    <td className="px-3 py-3.5 text-slate-300">{m.budget ?? "–"}</td>
                    <td className="px-3 py-3.5"><IntervalBadge interval={m.billing_interval} /></td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-200">{formatMoney(m.amount)}</td>
                    <td className="px-3 py-3.5"><DueText member={m} today={today} /></td>
                    <td className="px-3 py-3.5"><StatusBadge status={m.status} /></td>
                    <td className="px-5 py-3.5"><RowActions member={m} onEdit={() => setEditing(m)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile-Karten */}
          <ul className="space-y-3 lg:hidden">
            {filtered.map((m) => (
              <li key={m.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-100">{m.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                      <Mail className="h-3 w-3 shrink-0" /> {m.email}
                    </p>
                    {m.phone && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="h-3 w-3 shrink-0" /> {m.phone}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Rhythmus</dt>
                    <dd className="mt-1"><IntervalBadge interval={m.billing_interval} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Betrag</dt>
                    <dd className="mt-1 tabular-nums text-slate-200">{formatMoney(m.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Nächste Zahlung</dt>
                    <dd className="mt-1"><DueText member={m} today={today} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Budget</dt>
                    <dd className="mt-1 text-slate-300">{m.budget ?? "–"}</dd>
                  </div>
                </dl>
                {m.notes && <p className="mt-3 rounded-lg bg-slate-950/60 px-3 py-2 text-xs text-slate-400">{m.notes}</p>}
                <div className="mt-3 border-t border-slate-800 pt-3">
                  <RowActions member={m} onEdit={() => setEditing(m)} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <MemberDialog open={editing !== null} member={editing ?? undefined} today={today} onClose={close} />
    </div>
  );
}
