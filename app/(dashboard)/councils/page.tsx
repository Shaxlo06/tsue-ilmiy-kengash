import Link from "next/link";
import { Building2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { requirePagePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Ilmiy kengashlar" };

export default async function CouncilsPage({ searchParams }: PageProps<"/councils">) {
  const s = await requirePagePermission("councils.view");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const showArchived = sp.archived === "1";
  const store = getStore();
  const [councils, specialties, users, applicants] = await Promise.all([
    store.listCouncils({ councilIds: s.councilIds, includeArchived: showArchived }),
    store.listSpecialties({ includeArchived: true }),
    store.listUsers(),
    store.listApplicants({ councilIds: s.councilIds }),
  ]);
  const spec = new Map(specialties.map((x) => [x.id, x]));
  const userName = new Map(users.map((u) => [u.id, u.full_name]));
  const rows = councils.filter((c) => !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  const manage = can(s.active, "councils.manage");

  return (
    <div>
      <PageHeader
        title="Ilmiy kengashlar"
        description="Ilmiy darajalar beruvchi kengashlar, ularning ixtisosliklari va vakolatlari"
        actions={manage && <Button asChild><Link href="/councils/new"><Plus /> Yangi kengash</Link></Button>}
      />
      <Card>
        <form className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Input name="q" defaultValue={q} placeholder="Shifr yoki nom bo‘yicha qidirish" className="max-w-xs" aria-label="Kengash qidirish" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="archived" value="1" defaultChecked={showArchived} className="accent-[var(--accent)]" /> Arxivlanganlarni ko‘rsatish</label>
          <Button variant="secondary" size="sm" type="submit">Filtrlash</Button>
          <span className="ml-auto text-xs text-muted">{rows.length} ta kengash</span>
        </form>
        {rows.length === 0 ? (
          <EmptyState icon={Building2} title="Kengash topilmadi" description="Qidiruv shartini o‘zgartiring yoki yangi kengash yarating." />
        ) : (
          <Table>
            <thead>
              <tr><Th>№</Th><Th>Kengash</Th><Th>Ixtisosliklar</Th><Th>Raisi / Ilmiy kotib</Th><Th>Vakolat</Th><Th className="text-right">Talabgorlar</Th><Th>Holat</Th></tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <Tr key={c.id}>
                  <Td className="font-bold text-brand">{c.number}</Td>
                  <Td>
                    <Link href={`/councils/${c.id}`} className="font-semibold text-brand hover:text-accent">{c.name}</Link>
                    <span className="block font-mono text-[11px] text-muted">{c.code}</span>
                  </Td>
                  <Td>
                    <div className="flex max-w-xs flex-wrap gap-1">
                      {c.specialties.map((cs) => <Badge key={cs.specialty_id} tone={cs.kind === "one_time" ? "info" : "green"} title={spec.get(cs.specialty_id)?.name}>{spec.get(cs.specialty_id)?.code}</Badge>)}
                    </div>
                  </Td>
                  <Td className="text-xs">
                    <span className="block">{c.chair_id ? userName.get(c.chair_id) : "—"}</span>
                    <span className="block text-muted">{c.secretary_id ? userName.get(c.secretary_id) : "—"}</span>
                  </Td>
                  <Td><div className="flex gap-1">{c.degree_phd && <Badge>PhD</Badge>}{c.degree_dsc && <Badge>DSc</Badge>}{c.is_one_time && <Badge tone="info">Bir martalik</Badge>}</div></Td>
                  <Td className="text-right tabular-nums">{applicants.filter((a) => a.council_id === c.id).length}</Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      {c.status === "archived" ? <Badge>Arxivlangan</Badge> : <Badge tone="success">Faol</Badge>}
                      {c.config_verified ? <Badge tone="success"><ShieldCheck className="size-3" />OAK tasdiqlangan</Badge> : <Badge tone="warning"><ShieldAlert className="size-3" />Tasdiqlanmagan</Badge>}
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <p className="mt-2 text-xs text-muted">Kengash qisqa kodi: {rows.map((c) => shortCouncilCode(c.code)).join(", ") || "—"}</p>
    </div>
  );
}
