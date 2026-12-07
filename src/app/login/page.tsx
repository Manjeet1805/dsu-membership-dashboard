import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login · DSU Membership" };

export default function LoginPage() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-teal-500/15 blur-3xl"
      />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/15 text-lg font-bold text-teal-300 ring-1 ring-teal-400/30">
            D
          </div>
          <h1 className="text-xl font-semibold text-white">DSU Membership</h1>
          <p className="mt-1 text-sm text-slate-400">
            Melde dich an, um die Mitglieder zu verwalten.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
