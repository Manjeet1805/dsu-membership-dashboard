import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { getNavCounts } from "@/lib/data";
import { requireSession } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireSession();
  const counts = await getNavCounts();

  return (
    <div className="min-h-dvh">
      <Sidebar counts={counts} />
      <main className="lg:pl-64">
        {/* Desktop-Topbar mit Theme- und Sprachwahl oben rechts */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-end gap-2 border-b border-slate-800/60 bg-slate-950/80 px-10 backdrop-blur lg:flex">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
