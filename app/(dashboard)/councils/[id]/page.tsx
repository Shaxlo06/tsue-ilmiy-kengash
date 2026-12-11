import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, ShieldAlert, ShieldCheck } from "lucide-react";
import { requirePagePermission } from "@/lib/auth/session";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { applicantBuckets, type ApplicantBucket } from "@/features/applicants/phase";
import { Fragment } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { SpecialtiesEditor } from "@/components/councils/specialties-editor";
import { CouncilStatusButton } from "@/components/councils/council-status-button";

export const metadata = { title: "Ilmiy kengash" };

export default async function CouncilDetailPage({ params }: PageProps<"/councils/[id]">) {
  const { id } = await params;
  const s = await requirePagePermission("councils.view", id);
  const store = getStore();
  const council = await store.getCouncil(id);
  if (!council) notFound();
  const [specialties, users, assignments, applicants, stages] = await Promise.all([
    store.listSpecialties({ includeArchived: true }),
    store.listUsers(),
    store.listAssignments(),
    store.listApplicants({ councilIds: [id] }),
    store.listWorkflowStages(),
  ]);
  const manage = can(s.active, "councils.manage", id);
  const user = new Map(users.map((u) => [u.id, u]));
  const spec = new Map(specialties.map((x) => [x.id, x]));
  const members = assignments.filter((a) => a.council_id === id && a.is_active);
  const count = (b: ApplicantBucket) => applicants.filter((a) => applicantBuckets(a, stages).has(b)).length;

  const info: [string, React.ReactNode][] = [
    ["Kengash shifri", <span key="c" className="font-mono">{council.code}</span>],
    ["Tashkilot", (await store.getOrganization()).name],
    ["OAK qarori", council.oak_decision_number ?? "—"],
    ["Qaror sanasi", formatDate(council.oak_decision_date)],
    ["Vakolat muddati", council.term_start || council.term_end ? `${formatDate(council.term_start)} — ${formatDate(council.term_end)}` : "—"],
    ["Vakolatlar", [council.degree_phd && "PhD", council.degree_dsc && "DSc"].filter(Boolean).join(", ")],
    ["Turi", council.is_one_time ? "Bir martalik" : "Doimiy"],
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={council.name}
        description={<span className="flex flex-wrap items-center gap-2">{council.code}{council.status === "archived" ? <Badge>Arxivlangan</Badge> : <Badge tone="success">Faol</Badge>}{council.config_verified ? <Badge tone="success"><ShieldCheck className="size-3" />OAK qarori bilan tasdiqlangan</Badge> : <Badge tone="warning"><ShieldAlert className="size-3" />Dastlabki konfiguratsiya — tasdiqlanmagan</Badge>}{council.is_demo && <Badge tone="demo">DEMO</Badge>}</span>}
        actions={manage && (
          <>
            <Button asChild variant="outline"><Link href={`/councils/${id}/edit`}><Pencil /> Tahrirlash</Link></Button>
            <CouncilStatusButton id={id} archived={council.status === "archived"} icon={council.status === "archived" ? <ArchiveRestore /> : <Archive />} />
          </>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[["Talabgorlar", applicants.length], ["Ekspertizada", count("expertise")], ["Seminarda", count("seminar")], ["Himoyaga tayyor", count("ready")], ["Himoya qilgan", count("defended")], ["Daraja tasdiqlangan", count("approved")]].map(([l, v]) => (
          <Card key={l as string} className="p-3"><p className="text-2xl font-extrabold tabular-nums text-brand">{v}</p><p className="text-xs font-semibold text-muted">{l}</p></Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.3fr]">
        <Card>
          <CardHeader><CardTitle>Kengash pasporti</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[150px_1fr] gap-x-3 gap-y-2 text-sm">
              {info.map(([k, v]) => (<Fragment key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></Fragment>))}
              <dt className="text-muted">Raisi</dt><dd className="font-medium">{council.chair_id ? user.get(council.chair_id)?.full_name : "—"}</dd>
              <dt className="text-muted">Rais o‘rinbosari</dt><dd className="font-medium">{council.deputy_chair_id ? user.get(council.deputy_chair_id)?.full_name : "—"}</dd>
              <dt className="text-muted">Ilmiy kotib</dt><dd className="font-medium">{council.secretary_id ? user.get(council.secretary_id)?.full_name : "—"}</dd>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Ixtisosliklar</CardTitle><span className="text-xs text-muted">Doimiy va bir martalik</span></CardHeader>
          {manage ? (
            <SpecialtiesEditor councilId={id} initial={council.specialties} options={specialties.filter((x) => x.status === "active" || council.specialties.some((cs) => cs.specialty_id === x.id)).map((x) => ({ id: x.id, code: x.code, name: x.name }))} />
          ) : (
            <Table>
              <thead><tr><Th>Shifr</Th><Th>Ixtisoslik</Th><Th>Turi</Th><Th>Daraja</Th></tr></thead>
              <tbody>{council.specialties.map((cs) => (
                <Tr key={cs.specialty_id}><Td className="font-mono text-xs">{spec.get(cs.specialty_id)?.code}</Td><Td>{spec.get(cs.specialty_id)?.name}</Td><Td>{cs.kind === "one_time" ? "Bir martalik" : "Doimiy"}</Td><Td>{[cs.degree_phd && "PhD", cs.degree_dsc && "DSc"].filter(Boolean).join(", ")}</Td></Tr>
              ))}</tbody>
            </Table>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Kengash tarkibi va biriktirilgan rollar</CardTitle><span className="text-xs text-muted">{members.length} ta tayinlov</span></CardHeader>
        <Table>
          <thead><tr><Th>F.I.Sh.</Th><Th>Rol</Th><Th>Ilmiy daraja / unvon</Th><Th>Login</Th></tr></thead>
          <tbody>
            {members.map((m) => {
              const u = user.get(m.user_id);
              return (
                <Tr key={m.id}>
                  <Td className="font-medium">{can(s.active, "users.view") ? <Link className="hover:text-accent" href={`/users/${m.user_id}`}>{u?.full_name}</Link> : u?.full_name}</Td>
                  <Td><Badge tone="green">{ROLE_LABELS[m.role]}</Badge></Td>
                  <Td className="text-xs text-muted">{[u?.academic_degree, u?.academic_title].filter(Boolean).join(", ") || "—"}</Td>
                  <Td className="font-mono text-xs">{u?.username}</Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
