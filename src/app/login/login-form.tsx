"use client";

import { useActionState } from "react";
import { Lock, LoaderCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { loginAction, type LoginState } from "./actions";

export function LoginForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );

  return (
    <form
      action={action}
      className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl backdrop-blur"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-300">
          {t.login.password}
        </span>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="password"
            name="password"
            required
            autoFocus
            autoComplete="current-password"
            className="input pl-9"
            placeholder="••••••••"
          />
        </div>
      </label>

      {state.error && (
        <p role="alert" className="text-sm text-rose-400">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending && <LoaderCircle className="h-4 w-4 animate-spin" />}
        {t.login.submit}
      </button>
    </form>
  );
}
