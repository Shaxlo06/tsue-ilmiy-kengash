import { Check, Minus } from "lucide-react";
import { requirePagePermission } from "@/lib/auth/session";
import { isGlobalRole, PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/auth/permissions";
import { ROLES } from "@/types/domain";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";

export const metadata = { title: "Rollar va vakolatlar" };

const PERM_LABELS: Record<string, string> = {
  "dashboard.view": "Bosh sahifa", "councils.view": "Kengashlarni ko‘rish", "councils.manage": "Kengashlarni boshqarish",
  "specialties.view": "Ixtisosliklarni ko‘rish", "specialties.manage": "Ixtisosliklarni boshqarish", "users.view": "Foydalanuvchilarni ko‘rish",
  "users.manage": "Foydalanuvchilarni boshqarish", "roles.view": "Rollar matritsasi", "applicants.view": "Talabgorlarni ko‘rish",
  "applicants.manage": "Talabgorlarni boshqarish", "analytics.view": "Analitika", "audit.view": "Audit jurnali",
  "integrations.view": "Integratsiyalar", "settings.manage": "Tizim sozlamalari", "workflow.manage": "Workflow shablonlari", "templates.manage": "Hujjat shablonlari",
};

export default async function RolesPage() {
  await requirePagePermission("roles.view");
  return (
    <div>
      <PageHeader title="Rollar va vakolatlar" description="Ruxsatlar matritsasi. Server action, API va RLS darajasida bir xil qoidalar qo‘llanadi." />
      <Card>
        <Table className="text-xs">
          <thead>
            <tr><Th className="sticky left-0 bg-card">Ruxsat</Th>{ROLES.map((r) => <Th key={r} className="text-center normal-case"><span className="block">{ROLE_LABELS[r]}</span><span className="font-normal">{isGlobalRole(r) ? "global" : "kengash doirasida"}</span></Th>)}</tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <Tr key={p}>
                <Td className="sticky left-0 bg-card"><span className="font-semibold">{PERM_LABELS[p]}</span><span className="block font-mono text-[10px] text-muted">{p}</span></Td>
                {ROLES.map((r) => <Td key={r} className="text-center">{ROLE_PERMISSIONS[r].includes(p) ? <Check className="mx-auto size-4 text-success" aria-label="bor" /> : <Minus className="mx-auto size-3 text-border" aria-label="yo‘q" />}</Td>)}
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <p className="mt-3 text-xs text-muted">Qo‘shimcha vakolatlar (seminar raisi, seminar kotibi, yetakchi tashkilot vakili, texnik kotib) va kabinetlarga xos ruxsatlar tegishli modullar bilan birga qo‘shiladi. <Badge>PERMISSIONS_MATRIX.md</Badge></p>
    </div>
  );
}
