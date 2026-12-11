import { requirePagePermission } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { PageHeader } from "@/components/dashboard/page-header";
import { CouncilForm } from "@/components/councils/council-form";

export const metadata = { title: "Yangi ilmiy kengash" };

export default async function NewCouncilPage() {
  await requirePagePermission("councils.manage");
  const store = getStore();
  const [users, councils] = await Promise.all([store.listUsers(), store.listCouncils({ councilIds: null, includeArchived: true })]);
  const nextNumber = Math.max(0, ...councils.map((c) => c.number)) + 1;
  return (
    <div>
      <PageHeader title="Yangi ilmiy kengash" description="Kengash yaratilgach, unga ixtisosliklar va a’zolar biriktiriladi." />
      <CouncilForm
        users={users.filter((u) => u.status === "active").map((u) => ({ id: u.id, label: `${u.full_name} (${u.username})` }))}
        defaults={{ number: nextNumber, code: "", name: `Ilmiy kengash №${nextNumber}`, oak_decision_number: "", oak_decision_date: "", term_start: "", term_end: "", chair_id: "", deputy_chair_id: "", secretary_id: "", is_one_time: false, degree_phd: true, degree_dsc: true, config_verified: false }}
      />
    </div>
  );
}
