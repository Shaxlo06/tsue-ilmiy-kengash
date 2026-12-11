import { GraduationCap, Plus, X } from "lucide-react";
import Link from "next/link";
import { requirePagePermission } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { cn, formatDate } from "@/lib/utils";
import { can } from "@/lib/auth/permissions";
import { todayIso } from "@/features/workflow/engine";
import { WORKFLOW_STATUSES, type WorkflowStatus } from "@/types/domain";
import { BUCKET_LABELS, progressPercent, type ApplicantBucket } from "@/features/applicants/phase";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge, STATUS_LABELS } from "@/components/workflow/status";

export const metadata = { title: "Talabgorlar" };

export default async function ApplicantsPage({ searchParams }: PageProps<"/applicants">) {
  const s = await requirePagePermission("applicants.view");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const degree = ["PHD", "DSC"].includes(str("degree")) ? (str("degree") as "PHD" | "DSC") : undefined;
  const phase = str("phase") in BUCKET_LABELS ? (str("phase") as ApplicantBucket) : undefined;
  const councilParam = str("council");
  const councilId = councilParam && (s.councilIds === null || s.councilIds.includes(councilParam)) ? councilParam : s.selectedCouncilId ?? undefined;
  const status = (WORKFLOW_STATUSES as readonly string[]).includes(str("status")) ? (str("status") as WorkflowStatus) : undefined;
  const q = str("q");
  const store = getStore();
  const [rows, councils, specialties, stages] = await Promise.all([
    store.listApplicants({ councilIds: s.councilIds, councilId, degree, phase, status, q }),
    store.listCouncils({ councilIds: s.councilIds }),
    store.listSpecialties({ includeArchived: true }),
    store.listWorkflowStages(),
  ]);
  const today = todayIso();
  const council = new Map(councils.map((c) => [c.id, shortCouncilCode(c.code)]));
  const spec = new Map(specialties.map((x) => [x.id, x.code]));
  const stage = new Map(stages.map((x) => [x.code, x]));
  const active = [degree && (degree === "PHD" ? "PhD" : "DSc"), phase && BUCKET_LABELS[phase], councilId && `Kengash ${council.get(councilId)}`, status && STATUS_LABELS[status], q && `“${q}”`].filter(Boolean);

  return (
    <div>
      <PageHeader
        title="Talabgorlar"
        description="PhD va DSc talabgorlari hamda ularning workflow bosqichlari"
        actions={can(s.active, "applicants.manage") && <Button asChild><Link href="/applicants/new"><Plus /> Yangi talabgor</Link></Button>}
      />
      <Card>
        <form className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Input name="q" defaultValue={q} placeholder="F.I.Sh. yoki mavzu" className="max-w-60" aria-label="Qidirish" />
          <Select name="council" defaultValue={councilId ?? ""} className="max-w-40" aria-label="Kengash"><option value="">Barcha kengashlar</option>{councils.map((c) => <option key={c.id} value={c.id}>{shortCouncilCode(c.code)}</option>)}</Select>
          <Select name="degree" defaultValue={degree ?? ""} className="max-w-32" aria-label="Daraja"><option value="">PhD va DSc</option><option value="PHD">PhD</option><option value="DSC">DSc</option></Select>
          <Select name="phase" defaultValue={phase ?? ""} className="max-w-56" aria-label="Jarayon bosqichi"><option value="">Barcha bosqichlar</option>{Object.entries(BUCKET_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select name="status" defaultValue={status ?? ""} className="max-w-52" aria-label="Bosqich holati"><option value="">Barcha holatlar</option>{(["OVERDUE", "REVISION_REQUIRED", "IN_PROGRESS", "UNDER_REVIEW", "SUBMITTED", "SCHEDULED", "COMPLETED"] as const).map((k) => <option key={k} value={k}>{STATUS_LABELS[k]}</option>)}</Select>
          <Button size="sm" variant="secondary" type="submit">Filtrlash</Button>
          {active.length > 0 && <Button asChild size="sm" variant="ghost"><Link href="/applicants"><X /> Tozalash</Link></Button>}
          <span className="ml-auto text-xs text-muted">{rows.length} ta talabgor</span>
        </form>
        {rows.length === 0 ? <EmptyState icon={GraduationCap} title="Talabgor topilmadi" description={active.length ? `Filtr: ${active.join(", ")}` : "Talabgorlar ilmiy kotib tomonidan ro‘yxatga olinadi (8-bosqich)."} /> : (
          <Table>
            <thead><tr><Th>F.I.Sh.</Th><Th>Daraja</Th><Th>Kengash / Ixtisoslik</Th><Th>Joriy bosqich</Th><Th>Holat</Th><Th className="text-right">Progress</Th><Th>Muddat</Th><Th>Himoya sanasi</Th></tr></thead>
            <tbody>
              {rows.map((a) => {
                const st = stage.get(a.current_stage_code);
                const pct = progressPercent(a, stages);
                return (
                  <Tr key={a.id}>
                    <Td><Link href={`/applicants/${a.id}`} className="font-semibold text-brand hover:text-accent">{a.full_name}</Link><span className="block max-w-xs truncate text-[11px] text-muted" title={a.dissertation_title}>{a.dissertation_title}</span></Td>
                    <Td><Badge tone={a.degree_type === "DSC" ? "info" : "green"}>{a.degree_type === "PHD" ? "PhD" : "DSc"}</Badge></Td>
                    <Td className="text-xs"><span className="font-semibold">{council.get(a.council_id)}</span> · <span className="font-mono">{spec.get(a.specialty_id)}</span></Td>
                    <Td className="text-xs">{st ? `${st.order}. ${st.name}` : a.current_stage_code}</Td>
                    <Td><StatusBadge status={a.current_stage_status} /></Td>
                    <Td className="text-right"><div className="ml-auto flex w-24 items-center gap-2"><div className="h-1.5 flex-1 rounded-full bg-surface-2"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div><span className="w-8 text-xs tabular-nums">{pct}%</span></div></Td>
                    <Td className={cn("text-xs tabular-nums", a.current_stage_deadline && a.current_stage_deadline < today && a.current_stage_status === "OVERDUE" && "font-bold text-error")}>{formatDate(a.current_stage_deadline)}</Td>
                    <Td className="text-xs">{formatDate(a.defense_date)}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
