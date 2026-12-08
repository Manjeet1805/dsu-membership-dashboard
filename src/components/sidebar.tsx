"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BellRing,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions";
import { useI18n } from "@/lib/i18n/client";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";

type Counts = { due: number; unpaid: number };

const NAV = [
  { href: "/", key: "overview", icon: LayoutDashboard },
  { href: "/members", key: "members", icon: Users },
  { href: "/due", key: "due", icon: BellRing, count: "due" },
  { href: "/unpaid", key: "unpaid", icon: TriangleAlert, count: "unpaid" },
  { href: "/history", key: "history", icon: History },
] as const;

function Brand() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 font-bold text-teal-300 ring-1 ring-teal-400/30">
        D
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-slate-50">{t.brand.name}</p>
        <p className="text-xs text-slate-500">{t.brand.tagline}</p>
      </div>
    </div>
  );
}

function NavLinks({ counts, onNavigate }: { counts: Counts; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();

  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const countKey = "count" in item ? item.count : null;
        const count = countKey ? counts[countKey] : 0;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? "bg-teal-500/10 text-teal-200 ring-1 ring-inset ring-teal-400/20"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? "text-teal-300" : "text-slate-500 group-hover:text-slate-300"}`} />
            <span className="flex-1">{t.nav[item.key]}</span>
            {count > 0 && (
              <span
                className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums ${
                  countKey === "due" ? "bg-amber-400 text-slate-950" : "bg-rose-500 text-white"
                }`}
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function LogoutButton() {
  const { t } = useI18n();
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-800/70 hover:text-slate-200"
      >
        <LogOut className="h-4 w-4" />
        {t.nav.logout}
      </button>
    </form>
  );
}

export function Sidebar({ counts }: { counts: Counts }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const totalAlerts = counts.due + counts.unpaid;

  // Body-Scroll sperren, solange das Mobile-Menü offen ist
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800/80 bg-slate-950/80 px-4 py-6 backdrop-blur lg:flex">
        <div className="mb-8 px-2">
          <Brand />
        </div>
        <NavLinks counts={counts} />
        <div className="mt-auto border-t border-slate-800/80 pt-4">
          <LogoutButton />
        </div>
      </aside>

      {/* Mobile Top-Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/85 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher compact />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="relative rounded-xl p-2 text-slate-300 hover:bg-slate-800"
          aria-label={t.nav.openMenu}
        >
          <Menu className="h-5 w-5" />
          {totalAlerts > 0 && (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-slate-950" />
          )}
        </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={t.nav.closeMenu}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="animate-dialog-in absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-slate-800 bg-slate-950 px-4 py-5">
            <div className="mb-8 flex items-center justify-between px-2">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
                aria-label={t.nav.closeMenu}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks counts={counts} onNavigate={() => setOpen(false)} />
            <div className="mt-auto border-t border-slate-800/80 pt-4">
              <LogoutButton />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
