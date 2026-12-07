import type { Metadata } from "next";
import { getMembers } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { AddMemberButton } from "@/components/member-form-dialog";
import { MembersTable } from "@/components/members-table";

export const metadata: Metadata = { title: "Mitglieder · DSU Membership" };

export default async function MembersPage() {
  await requireSession();
  const [members, today] = [await getMembers(), todayISO()];

  return (
    <>
      <PageHeader
        title="Mitglieder"
        description="Alle Coaching-Mitglieder mit Zahlungsrhythmus und nächster Fälligkeit."
        actions={<AddMemberButton today={today} />}
      />
      <MembersTable members={members} today={today} />
    </>
  );
}
