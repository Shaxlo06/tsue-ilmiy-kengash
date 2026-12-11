import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, CircleDashed, Undo2 } from "lucide-react";
import { requireSession, type SessionContext } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { computeKpis, stageDistribution } from "@/features/analytics/kpi";
import { applicantBuckets, progressPercent } from "@/features/applicants/phase";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { StageBarChart } from "@/components/charts/stage-bar-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import type { IconName } from "@/components/dashboard/nav-config";
import { WorkflowTimeline } from "@/components/workflow/workflow-timeline";
import { StatusBadge } from "@/components/workflow/status";
import { attentionReason, requirementsOf, todayIso } from "@/features/workflow/engine";
import { cn, formatDate } from "@/lib/utils";

export const metadata = { title: "Bosh sahifa" };

export default async function DashboardPage() {
  const s = await requireSession();
  if (can(s.active, "applicants.view")) return <MonitoringDashboard s={s} />;
  return <RoleHome s={s} />;
}

async function MonitoringDashboard({ s }: { s: SessionContext }) {
  const store = getStore();
  const scope = s.selectedCouncilId ? [s.selectedCouncilId] : s.councilIds;
  const [councils, specialties, assignments, applicants, stages] = await Promise.all([
    store.listCouncils({ councilIds: scope }),
    store.listSpecialties(),
    can(s.active, "users.view") || can(s.active, "councils.view") ? store.listAssignments() : Promise.resolve([]),
    store.listApplicants({ councilIds: scope }),
    store.listWorkflowStages(),
  ]);
  const k = computeKpis({ councils, specialties, assignments, applicants, stages });
  const qs = s.selectedCouncilId ? `&council=${s.selectedCouncilId}` : "";
  const cards: { label: string; value: number; href: string; icon: IconName }[] = [
    { label: "Ilmiy kengashlar", value: k.councils, href: "/councils", icon: "building" },
    { label: "Ixtisosliklar", value: k.specialties, href: "/specialties", icon: "book" },
    { label: "Kengash a’zolari", value: k.councilMembers, href: can(s.active, "users.view") ? "/users?role=COUNCIL_MEMBER" : "/councils", icon: "users" },
    { label: "PhD talabgorlari", value: k.phd, href: `/applicants?degree=PHD${qs}`, icon: "graduation" },
    { label: "DSc talabgorlari", value: k.dsc, href: `/applicants?degree=DSC${qs}`, icon: "star" },
    { label: "Ekspertizadagi dissertatsiyalar", value: k.expertise, href: `/applicants?phase=expertise${qs}`, icon: "clipboard" },
    { label: "Seminar jarayonidagilar", value: k.seminar, href: `/applicants?phase=seminar${qs}`, icon: "presentation" },
    { label: "Himoyaga tayyor", value: k.ready, href: `/applicants?phase=ready${qs}`, icon: "list-checks" },
    { label: "Himoya qilganlar", value: k.defended, href: `/applicants?phase=defended${qs}`, icon: "gavel" },
    { label: "OAK tasdig‘ini kutayotganlar", value: k.awaitingOak, href: `/applicants?phase=awaiting_oak${qs}`, icon: "landmark" },
    { label: "Tasdiqlangan ilmiy darajalar", value: k.approved, href: `/applicants?phase=approved${qs}`, icon: "vote" },
  ];
  const unverified = councils.filter((c) => !c.config_verified).length;
  const perCouncil = councils.map((c) => {
    const apps = applicants.filter((a) => a.council_id === c.id);
    return {
      c,
      phd: apps.filter((a) => a.degree_type === "PHD").length,
      dsc: apps.filter((a) => a.degree_type === "DSC").length,
      ready: apps.filter((a) => applicantBuckets(a, stages).has("ready")).length,
      overdue: apps.filter((a) => a.current_stage_status === "OVERDUE").length,
    };
  });
  const selected = councils.find((c) => c.id === s.selectedCouncilId);
  const today = todayIso();
  const ORDER = { overdue: 0, revision: 1, due_soon: 2 } as const;
  const attention = applicants
    .map((a) => ({ a, reason: attentionReason(a, today) }))
    .filter((x): x is { a: typeof x.a; reason: NonNullable<typeof x.reason> } => x.reason !== null)
    .sort((x, y) => ORDER[x.reason] - ORDER[y.reason] || (x.a.current_stage_deadline ?? "").localeCompare(y.a.current_stage_deadline ?? ""));
  const count = (r: keyof typeof ORDER) => attention.filter((x) => x.reason === r).length;
  const stageName = new Map(stages.map((x) => [x.code, `${x.order}. ${x.name}`]));
  const councilCode = new Map(councils.map((c) => [c.id, shortCouncilCode(c.code)]));

  return (
    <div className="space-y-4">
      <section className="geo-pattern relative overflow-hidden rounded-[var(--radius-card)] border border-border">
        <div className="relative flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-white/90 via-white/70 to-white/10 px-5 py-4 dark:from-card/95 dark:via-card/70 dark:to-card/10">
          <div>
            <p className="text-xs font-semibold text-muted">{ROLE_LABELS[s.active.role]} · {s.user.full_name}</p>
            <h1 className="text-xl font-extrabold text-brand">{selected ? `${selected.name} (${shortCouncilCode(selected.code)})` : "Barcha ilmiy kengashlar monitoringi"}</h1>
            <p className="text-xs text-muted">Ko‘rsatkichlar ma’lumotlar bazasidan real vaqtda hisoblanadi. Kartochkani bosib, filtrlangan ro‘yxatni oching.</p>
          </div>
          {s.mode === "demo" && <Badge tone="demo">DEMO MA’LUMOTLAR</Badge>}
        </div>
      </section>

      {unverified > 0 && can(s.active, "councils.manage") && (
        <Link href="/councils" className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm hover:bg-warning/15">
          <AlertTriangle className="size-4 shrink-0 text-warning" />
          <span><b>{unverified} ta kengash</b> konfiguratsiyasi rasmiy OAK qarori asosida hali tasdiqlanmagan.</span>
          <ArrowRight className="ml-auto size-4 text-muted" />
        </Link>
      )}

      <section aria-label="Asosiy ko‘rsatkichlar" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {cards.map((c, i) => <KpiCard key={c.label} {...c} index={i} />)}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Talabgorlarning bosqichlar bo‘yicha taqsimoti</CardTitle>
            <span className="text-xs text-muted">Jami: {applicants.length}</span>
          </CardHeader>
          <CardContent className="pt-2">
            <StageBarChart data={stageDistribution(applicants, stages)} />
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer font-semibold text-accent">Jadval ko‘rinishi</summary>
              <ol className="mt-2 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
                {stageDistribution(applicants, stages).map((r) => (
                  <li key={r.code} className="flex justify-between border-b border-border/50 py-0.5"><span className="text-muted">{r.order}. {r.name}</span><b className="tabular-nums">{r.count}</b></li>
                ))}
              </ol>
            </details>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Kengashlar kesimida</CardTitle></CardHeader>
          <Table>
            <thead><tr><Th>Kengash</Th><Th className="text-right">PhD</Th><Th className="text-right">DSc</Th><Th className="text-right">Tayyor</Th><Th className="text-right">Muddati o‘tgan</Th></tr></thead>
            <tbody>
              {perCouncil.map(({ c, phd, dsc, ready, overdue }) => (
                <Tr key={c.id}>
                  <Td><Link href={`/councils/${c.id}`} className="font-semibold text-brand hover:text-accent">{shortCouncilCode(c.code)}</Link><span className="block text-[11px] text-muted">{c.name}</span></Td>
                  <Td className="text-right tabular-nums">{phd}</Td>
                  <Td className="text-right tabular-nums">{dsc}</Td>
                  <Td className="text-right tabular-nums">{ready}</Td>
                  <Td className="text-right tabular-nums">{overdue ? <Badge tone="error">{overdue}</Badge> : 0}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Diqqat talab qiladi</CardTitle>
          <span className="flex flex-wrap gap-2 text-xs">
            <Link href={`/applicants?status=OVERDUE${qs}`} className="hover:underline"><Badge tone="error">Muddati o‘tgan: {count("overdue")}</Badge></Link>
            <Link href={`/applicants?status=REVISION_REQUIRED${qs}`} className="hover:underline"><Badge tone="warning">Qayta ishlash: {count("revision")}</Badge></Link>
            <Badge tone="info">7 kun ichida: {count("due_soon")}</Badge>
          </span>
        </CardHeader>
        {attention.length === 0 ? (
          <CardContent><p className="text-sm text-muted">Hozircha muddati o‘tgan yoki qayta ishlash talab etilgan jarayon yo‘q.</p></CardContent>
        ) : (
          <Table>
            <thead><tr><Th>Talabgor</Th><Th>Kengash</Th><Th>Joriy bosqich</Th><Th>Holat</Th><Th>Muddat</Th></tr></thead>
            <tbody>
              {attention.slice(0, 8).map(({ a }) => (
                <Tr key={a.id}>
                  <Td><Link href={`/applicants/${a.id}`} className="font-semibold text-brand hover:text-accent">{a.full_name}</Link></Td>
                  <Td className="text-xs font-semibold">{councilCode.get(a.council_id)}</Td>
                  <Td className="text-xs">{stageName.get(a.current_stage_code)}</Td>
                  <Td><StatusBadge status={a.current_stage_status} /></Td>
                  <Td className={cn("text-xs tabular-nums", a.current_stage_status === "OVERDUE" && "font-bold text-error")}>{formatDate(a.current_stage_deadline)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

/** Kengashga bog'langan, monitoring huquqi bo'lmagan rollar uchun bosh sahifa */
async function RoleHome({ s }: { s: SessionContext }) {
  const store = getStore();
  const council = s.active.council_id ? await store.getCouncil(s.active.council_id) : null;
  const stages = await store.listWorkflowStages();
  const ownRow = s.active.role === "APPLICANT" && s.active.council_id
    ? (await store.listApplicants({ councilIds: [s.active.council_id] })).find((a) => a.profile_id === s.user.id) ?? null
    : null;
  const [own, reqs] = ownRow ? await Promise.all([store.getApplicant(ownRow.id), store.listStageRequirements()]) : [null, []];
  const curStage = own ? stages.find((x) => x.code === own.current_stage_code) : undefined;
  const curState = own?.stages.find((x) => x.stage_code === own.current_stage_code);
  return (
    <div className="space-y-4">
      <section className="geo-pattern overflow-hidden rounded-[var(--radius-card)] border border-border">
        <div className="bg-gradient-to-r from-white/90 via-white/70 to-white/10 px-5 py-4 dark:from-card/95 dark:to-card/10">
          <p className="text-xs font-semibold text-muted">{ROLE_LABELS[s.active.role]}</p>
          <h1 className="text-xl font-extrabold text-brand">Xush kelibsiz, {s.user.full_name}</h1>
          {council && <p className="text-xs text-muted">{council.name} · {council.code}</p>}
        </div>
      </section>
      {own ? (
        <Card>
          <CardHeader>
            <CardTitle>Dissertatsiya jarayoni</CardTitle>
            <Badge tone="green">Progress: {progressPercent(own, stages)}%</Badge>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold">{own.dissertation_title}</p>
            <p className="mb-4 text-xs text-muted">{own.degree_type === "PHD" ? "PhD" : "DSc"} · Ilmiy rahbar: {own.supervisor_name ?? "—"}</p>
            <WorkflowTimeline stages={stages} currentCode={own.current_stage_code} currentStatus={own.current_stage_status} states={own.stages} />
          </CardContent>
        </Card>
      ) : null}
      {own && curStage && curState ? (
        <Card>
          <CardHeader>
            <CardTitle>Joriy bosqich: {curStage.order}. {curStage.name}</CardTitle>
            <span className="flex items-center gap-2 text-xs text-muted"><StatusBadge status={curState.status} />{curState.deadline && <>Muddat: <b className={cn(curState.status === "OVERDUE" && "text-error")}>{formatDate(curState.deadline)}</b></>}</span>
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-xs text-muted">Bosqichni yakunlash uchun quyidagi bandlar ilmiy kotib tomonidan tasdiqlanishi kerak. Hujjat yuklash moduli keyingi bosqichda ishga tushiriladi.</p>
            <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Joriy bosqich bandlari">
              {requirementsOf(curStage.code, reqs).map((r) => {
                const c = own.checks.find((x) => x.requirement_code === r.code);
                const st = c?.status ?? "pending";
                return (
                  <li key={r.code} className="flex items-start gap-2.5 px-3 py-2 text-sm">
                    <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", st === "approved" ? "bg-success text-white" : st === "returned" ? "bg-warning text-white" : "border border-border text-muted")} aria-hidden>
                      {st === "approved" ? <Check className="size-3" /> : st === "returned" ? <Undo2 className="size-3" /> : <CircleDashed className="size-3" />}
                    </span>
                    <span>
                      {r.name}
                      <span className="block text-[11px] text-muted">{st === "approved" ? "Tasdiqlangan" : st === "returned" ? `Kamchilik: ${c?.comment}` : "Kutilmoqda"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            {curState.comment && <p className="mt-2 text-xs text-muted">Kotib izohi: {curState.comment}</p>}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent>
            <p className="text-sm text-text">
              <b>{ROLE_LABELS[s.active.role]}</b> kabineti modullari (master reja, 10-bosqich) ishlab chiqilmoqda. Sidebar’dagi faolsiz bandlar keyingi bosqichlarda ishga tushiriladi.
            </p>
            {s.assignments.length > 1 && <p className="mt-2 text-xs text-muted">Sizga bir nechta rol biriktirilgan — yuqoridagi “Rolni almashtirish” orqali boshqa kabinetga o‘ting.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
