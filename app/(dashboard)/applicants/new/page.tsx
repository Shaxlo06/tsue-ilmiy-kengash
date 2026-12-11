import { requirePagePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/dashboard/page-header";
import { ApplicantForm } from "@/components/applicants/applicant-form";
import { EmptyState } from "@/components/ui/empty-state";
import { manageableCouncilOptions } from "@/features/applicants/form-data";

export const metadata = { title: "Talabgorni ro‘yxatga olish" };

export default async function NewApplicantPage() {
  const s = await requirePagePermission("applicants.manage");
  const councils = await manageableCouncilOptions(s);
  const preselected = s.selectedCouncilId && councils.some((c) => c.id === s.selectedCouncilId) ? s.selectedCouncilId : councils.length === 1 ? councils[0].id : "";
  return (
    <div>
      <PageHeader title="Talabgorni ro‘yxatga olish" description="Talabgor joriy workflow shablonining 1-bosqichidan boshlaydi; muddatlar avtomatik hisoblanadi." />
      {councils.length === 0 ? (
        <EmptyState title="Faol kengash yo‘q" description="Talabgorni ro‘yxatga olish uchun sizga biriktirilgan faol ilmiy kengash kerak." />
      ) : (
        <ApplicantForm
          councils={councils}
          canCreateAccount={can(s.active, "users.manage")}
          defaults={{ council_id: preselected, full_name: "", birth_date: "", degree_type: "PHD", specialty_id: "", dissertation_title: "", supervisor_name: "", performing_organization: "" }}
        />
      )}
    </div>
  );
}
