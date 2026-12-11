import Link from "next/link";
import { requirePagePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { SpecialtyDialog } from "@/components/specialties/specialty-dialog";
import { SpecialtyStatusButton } from "@/components/specialties/specialty-status-button";

export const metadata = { title: "Ixtisosliklar" };

export default async function SpecialtiesPage() {
  const s = await requirePagePermission("specialties.view");
  const manage = can(s.active, "specialties.manage");
  const store = getStore();
  const [specialties, councils, applicants] = await Promise.all([
    store.listSpecialties({ includeArchived: manage }),
    store.listCouncils({ councilIds: s.councilIds }),
    store.listApplicants({ councilIds: s.councilIds }),
  ]);
  return (
    <div>
      <PageHeader title="Ixtisosliklar" description="Ilmiy ixtisosliklar ma’lumotnomasi va kengashlarga biriktirilishi" actions={manage && <SpecialtyDialog />} />
      <Card>
        <Table>
          <thead><tr><Th>Shifr</Th><Th>Ixtisoslik nomi</Th><Th>Kengashlar</Th><Th className="text-right">Talabgorlar</Th><Th>Holat</Th>{manage && <Th />}</tr></thead>
          <tbody>
            {specialties.map((sp) => {
              const cs = councils.filter((c) => c.specialties.some((x) => x.specialty_id === sp.id));
              return (
                <Tr key={sp.id}>
                  <Td className="font-mono text-xs font-bold">{sp.code}</Td>
                  <Td className="font-medium">{sp.name}</Td>
                  <Td><div className="flex flex-wrap gap-1">{cs.map((c) => <Link key={c.id} href={`/councils/${c.id}`}><Badge tone="green">{shortCouncilCode(c.code)}</Badge></Link>)}{!cs.length && <span className="text-xs text-muted">—</span>}</div></Td>
                  <Td className="text-right tabular-nums">{applicants.filter((a) => a.specialty_id === sp.id).length}</Td>
                  <Td>{sp.status === "active" ? <Badge tone="success">Faol</Badge> : <Badge>Arxivlangan</Badge>}</Td>
                  {manage && <Td className="whitespace-nowrap text-right"><SpecialtyDialog specialty={sp} /><SpecialtyStatusButton id={sp.id} code={sp.code} archived={sp.status === "archived"} /></Td>}
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
