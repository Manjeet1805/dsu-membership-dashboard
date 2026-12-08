import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { getMembers } from "@/lib/data";
import { requireSession } from "@/lib/session";
import { todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { AddMemberButton } from "@/components/member-form-dialog";
import { MembersTable } from "@/components/members-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: `${t.meta.members} · DSU Membership` };
}

export default async function MembersPage() {
  await requireSession();
  const [members, { t }] = await Promise.all([getMembers(), getI18n()]);
  const today = todayISO();

  return (
    <>
      <PageHeader
        title={t.members.title}
        description={t.members.description}
        actions={<AddMemberButton today={today} />}
      />
      <MembersTable members={members} today={today} />
    </>
  );
}
