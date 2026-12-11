import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { PageHeader } from "@/components/dashboard/page-header";
import { ApplicantForm } from "@/components/applicants/applicant-form";
import { manageableCouncilOptions } from "@/features/applicants/form-data";

export const metadata = { title: "Talabgorni tahrirlash" };

export default async function EditApplicantPage({ params }: PageProps<"/applicants/[id]/edit">) {
  const { id } = await params;
  const s = await requireSession();
  const a = await getStore().getApplicant(id);
  if (!a || (s.councilIds !== null && !s.councilIds.includes(a.council_id))) notFound();
  if (!can(s.active, "applicants.manage", a.council_id)) redirect("/forbidden");
  const councils = await manageableCouncilOptions(s);
  return (
    <div>
      <PageHeader title="Talabgorni tahrirlash" description={a.full_name} />
      <ApplicantForm
        id={a.id}
        councils={councils}
        canCreateAccount={false}
        defaults={{
          council_id: a.council_id, full_name: a.full_name, birth_date: a.birth_date ?? "", degree_type: a.degree_type, specialty_id: a.specialty_id,
          dissertation_title: a.dissertation_title, supervisor_name: a.supervisor_name ?? "", performing_organization: a.performing_organization ?? "",
        }}
      />
    </div>
  );
}
