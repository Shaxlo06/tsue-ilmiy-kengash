"use client";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, CircleDashed, RotateCcw, ShieldAlert, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { ApplicantStageState, RequirementCheck, StageRequirement, WorkflowStatus } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { StatusBadge, STATUS_LABELS } from "@/components/workflow/status";
import { cn, formatDate } from "@/lib/utils";
import { MANUAL_STATUSES, MIN_REASON } from "@/features/workflow/engine";
import { advanceStageAction, returnStageAction, setCheckAction, updateStageAction, type ApplicantActionResult } from "@/features/applicants/actions";

type Opt = { id: string; label: string };

export function WorkflowPanel({
  applicantId,
  canManage,
  stage,
  state,
  requirements,
  checks,
  previousStages,
  responsibles,
  completed,
}: {
  applicantId: string;
  canManage: boolean;
  stage: { code: string; order: number; name: string };
  state: ApplicantStageState;
  requirements: StageRequirement[];
  checks: RequirementCheck[];
  previousStages: { code: string; label: string }[];
  responsibles: Opt[];
  completed: boolean;
}) {
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<null | { kind: "exception" } | { kind: "return" } | { kind: "returnCheck"; code: string; name: string }>(null);
  const [text, setText] = useState("");
  const [target, setTarget] = useState(previousStages.at(-1)?.code ?? "");
  const [dialogError, setDialogError] = useState<string>();
  const checkOf = (code: string) => checks.find((c) => c.requirement_code === code);
  const missing = requirements.filter((r) => r.mandatory && checkOf(r.code)?.status !== "approved");
  const editable = canManage && !completed;

  const run = (fn: () => Promise<ApplicantActionResult>, success: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.error) {
        const fe = res.fieldErrors && Object.values(res.fieldErrors)[0];
        setDialogError(fe ?? res.error);
        toast.error(fe ?? res.error);
        return;
      }
      toast.success(success);
      setDialogError(undefined);
      after?.();
    });

  const closeDialog = () => {
    setDialog(null);
    setText("");
    setDialogError(undefined);
  };

  const onStageSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    run(() => updateStageAction(applicantId, Object.fromEntries(fd)), "Bosqich ma’lumotlari saqlandi");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Joriy bosqich · {stage.order}/19</p>
          <h2 className="text-lg font-bold text-brand" data-testid="current-stage">{stage.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <StatusBadge status={state.status} />
            <span>Boshlangan: {formatDate(state.started_at)}</span>
            {state.deadline && <span className={cn(state.status === "OVERDUE" && "font-bold text-error")}>Muddat: {formatDate(state.deadline)}</span>}
          </div>
        </div>
        {completed && <p className="rounded-lg bg-success/10 px-3 py-2 text-sm font-semibold text-success">Jarayon to‘liq yakunlangan</p>}
      </div>

      <section aria-labelledby="checklist-h">
        <h3 id="checklist-h" className="mb-2 text-sm font-bold">Majburiy bandlar <span className="font-normal text-muted">({requirements.length - missing.length}/{requirements.length} tasdiqlangan)</span></h3>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {requirements.map((r) => {
            const c = checkOf(r.code);
            const st = c?.status ?? "pending";
            return (
              <li key={r.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2" data-testid={`req-${r.code}`}>
                <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", st === "approved" ? "bg-success text-white" : st === "returned" ? "bg-warning text-white" : "border border-border text-muted")} aria-hidden>
                  {st === "approved" ? <Check className="size-3.5" /> : st === "returned" ? <Undo2 className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{r.name}</span>
                  <span className="block text-[11px] text-muted">
                    {st === "approved" ? `Tasdiqlangan · ${formatDate(c?.checked_at, true)}` : st === "returned" ? `Qaytarilgan: ${c?.comment}` : "Kutilmoqda"}
                  </span>
                </span>
                {editable && (
                  <span className="flex gap-1">
                    {st !== "approved" && (
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setCheckAction(applicantId, { code: r.code, status: "approved", comment: "" }), "Band tasdiqlandi")}>
                        <Check /> Tasdiqlash
                      </Button>
                    )}
                    {st !== "returned" && (
                      <Button size="sm" variant="outline" disabled={pending} onClick={() => setDialog({ kind: "returnCheck", code: r.code, name: r.name })}>
                        <Undo2 /> Qaytarish
                      </Button>
                    )}
                    {st !== "pending" && (
                      <Button size="sm" variant="ghost" disabled={pending} aria-label={`${r.name} — belgini bekor qilish`} onClick={() => run(() => setCheckAction(applicantId, { code: r.code, status: "pending", comment: "" }), "Belgi bekor qilindi")}>
                        <RotateCcw />
                      </Button>
                    )}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {editable && (
        <>
          <form onSubmit={onStageSubmit} className="grid gap-3 rounded-lg border border-border bg-surface-2/50 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(190px,1.2fr)_minmax(150px,0.8fr)_1.5fr]" aria-label="Bosqich ma’lumotlari">
            <div>
              <Label htmlFor="st-status">Holat</Label>
              <Select id="st-status" name="status" defaultValue={(MANUAL_STATUSES as readonly WorkflowStatus[]).includes(state.status) ? state.status : "IN_PROGRESS"}>
                {MANUAL_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="st-deadline">Muddat</Label>
              <Input id="st-deadline" name="deadline" type="date" defaultValue={state.deadline ?? ""} />
            </div>
            <div className="sm:col-span-2 lg:col-span-1">
              <Label htmlFor="st-resp">Mas’ul shaxs</Label>
              <Select id="st-resp" name="responsible_id" defaultValue={state.responsible_id ?? ""}>
                <option value="">— Belgilanmagan —</option>
                {responsibles.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </Select>
            </div>
            <div className="sm:col-span-2 lg:col-span-2">
              <Label htmlFor="st-comment">Izoh</Label>
              <Input id="st-comment" name="comment" defaultValue={state.comment ?? ""} maxLength={1000} />
            </div>
            <div className="flex items-end"><Button type="submit" variant="secondary" disabled={pending} className="w-full">Saqlash</Button></div>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={pending || missing.length > 0} onClick={() => run(() => advanceStageAction(applicantId, { exception: false, reason: "" }), "Keyingi bosqichga o‘tkazildi")}>
              Keyingi bosqichga o‘tkazish <ArrowRight />
            </Button>
            {missing.length > 0 && (
              <Button variant="outline" disabled={pending} onClick={() => setDialog({ kind: "exception" })}>
                <ShieldAlert /> Istisno tartibida o‘tkazish
              </Button>
            )}
            {previousStages.length > 0 && (
              <Button variant="ghost" disabled={pending} onClick={() => setDialog({ kind: "return" })}>
                <ArrowLeft /> Ortga qaytarish
              </Button>
            )}
            {missing.length > 0 && <span className="text-xs text-muted">{missing.length} ta majburiy band tasdiqlanmagan</span>}
          </div>
        </>
      )}
      {!canManage && <p className="text-xs text-muted">Siz bu jarayonni faqat ko‘rish huquqiga egasiz.</p>}

      <Dialog
        open={dialog !== null}
        onClose={closeDialog}
        title={dialog?.kind === "exception" ? "Istisno tartibida o‘tkazish" : dialog?.kind === "return" ? "Oldingi bosqichga qaytarish" : "Bandni qaytarish"}
        description={
          dialog?.kind === "exception"
            ? "Majburiy bandlar bajarilmagan. Istisno sababi tarixda va audit jurnalida saqlanadi."
            : dialog?.kind === "returnCheck" ? dialog.name : "Tanlangan bosqich “Qayta ishlash talab etiladi” holatiga o‘tadi."
        }
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!dialog) return;
            if (dialog.kind === "exception") run(() => advanceStageAction(applicantId, { exception: true, reason: text }), "Istisno tartibida o‘tkazildi", closeDialog);
            else if (dialog.kind === "return") run(() => returnStageAction(applicantId, { to_stage_code: target, reason: text }), "Bosqich ortga qaytarildi", closeDialog);
            else run(() => setCheckAction(applicantId, { code: dialog.code, status: "returned", comment: text }), "Band qaytarildi", closeDialog);
          }}
        >
          {dialog?.kind === "exception" && (
            <ul className="list-disc rounded-lg bg-warning/10 py-2 pl-8 pr-3 text-xs">
              {missing.map((m) => <li key={m.code}>{m.name}</li>)}
            </ul>
          )}
          {dialog?.kind === "return" && (
            <div>
              <Label htmlFor="ret-stage">Qaysi bosqichga</Label>
              <Select id="ret-stage" value={target} onChange={(e) => setTarget(e.target.value)}>
                {previousStages.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="dlg-text">{dialog?.kind === "returnCheck" ? "Kamchilik (izoh)" : "Sabab"}</Label>
            <Textarea id="dlg-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} required minLength={dialog?.kind === "returnCheck" ? 3 : MIN_REASON} maxLength={1000} />
            <p className="mt-1 text-[11px] text-muted">{dialog?.kind === "returnCheck" ? "Kamida 3 belgi." : `Kamida ${MIN_REASON} belgi.`}</p>
            <FieldError>{dialogError}</FieldError>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={closeDialog}>Bekor qilish</Button>
            <Button type="submit" disabled={pending} variant={dialog?.kind === "returnCheck" ? "outline" : "primary"}>Tasdiqlash</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
