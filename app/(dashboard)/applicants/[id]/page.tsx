import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, History, Pencil, ShieldAlert } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { progressPercent } from "@/features/applicants/phase";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { DONE_STATUSES, requirementsOf } from "@/features/workflow/engine";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkflowTimeline } from "@/components/workflow/workflow-timeline";
import { STATUS_LABELS } from "@/components/workflow/status";
import { WorkflowPanel } from "@/components/applicants/workflow-panel";

export async function generateMetadata({ params }: PageProps<"/applicants/[id]">) {
  const { id } = await params;
  const a = await getStore().getApplicant(id).catch(() => null);
  return { title: a ? a.full_name : "Talabgor" };
}

export default async function ApplicantPage({ params }: PageProps<"/applicants/[id]">) {
  const { id } = await params;
  const s = await requireSession();
  const store = getStore();
  const a = await store.getApplicant(id);
  // Kengash doirasidan tashqari — mavjudligini ham oshkor qilmaymiz
  if (!a || (s.councilIds !== null && !s.councilIds.includes(a.council_id))) notFound();
  if (!can(s.active, "applicants.view", a.council_id)) redirect("/forbidden");

  const [stages, reqs, council, specialties, users, assignments] = await Promise.all([
    store.listWorkflowStages(),
    store.listStageRequirements(),
    store.getCouncil(a.council_id),
    store.listSpecialties({ includeArchived: true }),
    store.listUsers(),
    store.listAssignments(),
  ]);
  const canManage = can(s.active, "applicants.manage", a.council_id);
  const cur = stages.find((x) => x.code === a.current_stage_code)!;
  const state = a.stages.find((x) => x.stage_code === a.current_stage_code)!;
  const completed = DONE_STATUSES.has(state.status) && cur.order === stages.at(-1)?.order;
  const spec = specialties.find((x) => x.id === a.specialty_id);
  const userName = new Map(users.map((u) => [u.id, u.full_name]));
  const councilUserIds = new Set(assignments.filter((x) => x.council_id === a.council_id && x.is_active).map((x) => x.user_id));
  const responsibles = users.filter((u) => councilUserIds.has(u.id) && u.status === "active").map((u) => ({ id: u.id, label: `${u.full_name} (${u.username})` }));
  const stageName = new Map(stages.map((x) => [x.code, `${x.order}. ${x.name}`]));
  const pct = progressPercent(a, stages);

  return (
    <div className="space-y-4">
      <PageHeader
        title={a.full_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={a.degree_type === "DSC" ? "info" : "green"}>{a.degree_type === "PHD" ? "PhD" : "DSc"}</Badge>
            <span>{council ? `${shortCouncilCode(council.code)} — ${council.name}` : "—"}</span>
            <span className="font-mono text-xs">{spec?.code}</span>
            {a.oak_approved && <Badge tone="success">Ilmiy daraja tasdiqlangan</Badge>}
            {a.is_demo && <Badge tone="demo">DEMO</Badge>}
          </span>
        }
        actions={canManage && <Button asChild variant="outline"><Link href={`/applicants/${a.id}/edit`}><Pencil /> Tahrirlash</Link></Button>}
      />

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardContent className="pt-4">
            <WorkflowPanel
              applicantId={a.id}
              canManage={canManage}
              stage={{ code: cur.code, order: cur.order, name: cur.name }}
              state={state}
              requirements={requirementsOf(cur.code, reqs)}
              checks={a.checks}
              previousStages={stages.filter((x) => x.order < cur.order).map((x) => ({ code: x.code, label: `${x.order}. ${x.name}` }))}
              responsibles={responsibles}
              completed={completed}
            />
            {state.responsible_id && <p className="mt-3 text-xs text-muted">Mas’ul: <b className="text-text">{userName.get(state.responsible_id) ?? "—"}</b></p>}
            {state.comment && <p className="mt-1 text-xs text-muted">Izoh: {state.comment}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Talabgor pasporti</CardTitle><span className="text-xs text-muted">Progress: <b className="text-text">{pct}%</b></span></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[150px_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted">Dissertatsiya mavzusi</dt><dd className="font-semibold">{a.dissertation_title}</dd>
              <dt className="text-muted">Ixtisoslik</dt><dd>{spec ? `${spec.code} — ${spec.name}` : "—"}</dd>
              <dt className="text-muted">Ilmiy rahbar</dt><dd>{a.supervisor_name ?? "—"}</dd>
              <dt className="text-muted">Bajarilgan tashkilot</dt><dd>{a.performing_organization ?? "—"}</dd>
              <dt className="text-muted">Tug‘ilgan sana</dt><dd>{formatDate(a.birth_date)}</dd>
              <dt className="text-muted">Tizimga kirish</dt><dd>{a.profile_id ? <span className="font-mono text-xs">{users.find((u) => u.id === a.profile_id)?.username ?? "biriktirilgan"}</span> : "Hisob yo‘q"}</dd>
              <dt className="text-muted">Workflow versiyasi</dt><dd>v{a.template_version}</dd>
              <dt className="text-muted">Ro‘yxatga olingan</dt><dd>{formatDate(a.created_at)}</dd>
            </dl>
            <div className="mt-3 h-1.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Jarayon bosqichlari</CardTitle><span className="text-xs text-muted">{cur.order}/{stages.length}</span></CardHeader>
        <CardContent><WorkflowTimeline stages={stages} currentCode={a.current_stage_code} currentStatus={a.current_stage_status} states={a.stages} /></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4" /> O‘tishlar tarixi</CardTitle><span className="text-xs text-muted">{a.transitions.length} ta yozuv · o‘zgartirib bo‘lmaydi</span></CardHeader>
        <CardContent>
          <ol className="space-y-2" data-testid="transitions">
            {a.transitions.map((t) => (
              <li key={t.id} className="flex flex-wrap items-start gap-x-3 gap-y-0.5 border-b border-border/60 pb-2 text-sm last:border-0">
                <span className="w-32 shrink-0 text-xs text-muted">{formatDate(t.created_at, true)}</span>
                <span className="min-w-0 flex-1">
                  {t.from_stage_code === null ? (
                    <span>Ro‘yxatga olindi — <b>{stageName.get(t.to_stage_code)}</b></span>
                  ) : t.from_stage_code === t.to_stage_code ? (
                    <span><b>{stageName.get(t.to_stage_code)}</b>: {t.from_status ? STATUS_LABELS[t.from_status] : "—"} <ArrowRight className="inline size-3" /> {STATUS_LABELS[t.to_status]}</span>
                  ) : (
                    <span>{stageName.get(t.from_stage_code)} <ArrowRight className="inline size-3" /> <b>{stageName.get(t.to_stage_code)}</b> <span className="text-xs text-muted">({STATUS_LABELS[t.to_status]})</span></span>
                  )}
                  {t.is_exception && <Badge tone="warning" className="ml-2"><ShieldAlert className="mr-1 inline size-3" />Istisno</Badge>}
                  {t.reason && <span className="block text-xs text-muted">Sabab: {t.reason}</span>}
                </span>
                <span className="text-xs text-muted">{t.created_by_name ?? "—"}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
