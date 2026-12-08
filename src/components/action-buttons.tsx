"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Ban, Check, LoaderCircle, RefreshCw, Undo2 } from "lucide-react";
import {
  markPaidAction,
  markUnpaidAction,
  runCheckAction,
  type ActionResult,
} from "@/app/actions";
import { useI18n } from "@/lib/i18n/client";

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { t } = useI18n();
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.message ?? t.common.error);
    });
  return { pending, error, run };
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="mt-1 text-xs text-rose-400">{error}</p>;
}

/** Buttons für eine fällige Zahlung: Bezahlt / Nicht bezahlt */
export function PaymentDecision({ paymentId }: { paymentId: string }) {
  const { pending, error, run } = useAction();
  const { t } = useI18n();
  const [which, setWhich] = useState<"paid" | "unpaid" | null>(null);

  return (
    <div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setWhich("paid");
            run(() => markPaidAction(paymentId));
          }}
          className="btn btn-sm btn-success flex-1 sm:flex-none"
        >
          {pending && which === "paid" ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          {t.due.paid}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setWhich("unpaid");
            run(() => markUnpaidAction(paymentId));
          }}
          className="btn btn-sm btn-danger flex-1 sm:flex-none"
        >
          {pending && which === "unpaid" ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Ban className="h-3.5 w-3.5" />
          )}
          {t.due.notPaid}
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}

/** "Doch bezahlt" für Einträge in der Nicht-bezahlt-Liste */
export function LatePaidButton({ paymentId }: { paymentId: string }) {
  const { pending, error, run } = useAction();
  const { t } = useI18n();
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => markPaidAction(paymentId))}
        className="btn btn-sm btn-success w-full sm:w-auto"
      >
        {pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}
        {t.unpaid.latePaid}
      </button>
      <ErrorText error={error} />
    </div>
  );
}

/** Manuell prüfen, was der Cron-Job sonst morgens macht */
export function RunCheckButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { t } = useI18n();

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await runCheckAction();
            setMsg({ ok: res.ok, text: res.message ?? "" });
          })
        }
        className="btn btn-secondary"
      >
        <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
        {t.due.checkNow}
      </button>
      {msg && (
        <p className={`text-xs ${msg.ok ? "text-slate-400" : "text-rose-400"}`}>{msg.text}</p>
      )}
    </div>
  );
}

/** Button mit Zwischenschritt "Sicher?" */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel,
  className = "btn btn-sm btn-ghost",
}: {
  onConfirm: () => Promise<ActionResult>;
  children: ReactNode;
  confirmLabel?: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const { pending, error, run } = useAction();
  const { t } = useI18n();

  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <button
        type="button"
        disabled={pending}
        className="btn btn-sm btn-danger"
        onClick={() => run(async () => {
          const res = await onConfirm();
          setAsking(false);
          return res;
        })}
      >
        {pending && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
        {confirmLabel ?? t.confirm.sure}
      </button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAsking(false)}>
        {t.common.back}
      </button>
      <ErrorText error={error} />
    </span>
  );
}
