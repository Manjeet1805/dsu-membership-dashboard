import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";
import { getNavCounts } from "@/lib/data";
import { requireSession } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireSession();
  const counts = await getNavCounts();

  return (
    <div className="min-h-dvh">
      <Sidebar counts={counts} />
      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
