import { notFound } from "next/navigation";
import { requirePagePermission } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { PageHeader } from "@/components/dashboard/page-header";
import { CouncilForm } from "@/components/councils/council-form";

export const metadata = { title: "Kengashni tahrirlash" };

export default async function EditCouncilPage({ params }: PageProps<"/councils/[id]/edit">) {
  const { id } = await params;
  await requirePagePermission("councils.manage", id);
  const store = getStore();
  const [c, users] = await Promise.all([store.getCouncil(id), store.listUsers()]);
  if (!c) notFound();
  return (
    <div>
      <PageHeader title={`Tahrirlash: ${c.name}`} description={c.code} />
      <CouncilForm
        id={c.id}
        users={users.filter((u) => u.status === "active" || [c.chair_id, c.deputy_chair_id, c.secretary_id].includes(u.id)).map((u) => ({ id: u.id, label: `${u.full_name} (${u.username})` }))}
        defaults={{
          number: c.number, code: c.code, name: c.name,
          oak_decision_number: c.oak_decision_number ?? "", oak_decision_date: c.oak_decision_date ?? "",
          term_start: c.term_start ?? "", term_end: c.term_end ?? "",
          chair_id: c.chair_id ?? "", deputy_chair_id: c.deputy_chair_id ?? "", secretary_id: c.secretary_id ?? "",
          is_one_time: c.is_one_time, degree_phd: c.degree_phd, degree_dsc: c.degree_dsc, config_verified: c.config_verified,
        }}
      />
    </div>
  );
}
