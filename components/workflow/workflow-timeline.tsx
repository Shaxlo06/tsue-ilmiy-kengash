import { AlertTriangle, Check, Clock } from "lucide-react";
import type { ApplicantStageState, WorkflowStageDef, WorkflowStatus } from "@/types/domain";
import { cn, formatDate } from "@/lib/utils";
import { STATUS_LABELS } from "./status";

/**
 * Timeline: joriy — och yashil, yakunlangan — yashil check, kamchilik — sariq, muddati o'tgan — qizil.
 * `states` berilsa har bir bosqich o'z holati va muddati bilan ko'rsatiladi.
 */
export function WorkflowTimeline({
  stages,
  currentCode,
  currentStatus,
  states,
}: {
  stages: WorkflowStageDef[];
  currentCode: string;
  currentStatus: WorkflowStatus;
  states?: ApplicantStageState[];
}) {
  const current = stages.find((s) => s.code === currentCode)?.order ?? 0;
  const byCode = new Map(states?.map((s) => [s.stage_code, s]));
  return (
    <ol className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Workflow bosqichlari">
      {stages.map((s) => {
        const st = byCode.get(s.code);
        const status = st?.status ?? (s.order === current ? currentStatus : undefined);
        const done = st ? ["COMPLETED", "APPROVED"].includes(st.status) : s.order < current || (s.order === current && ["COMPLETED", "APPROVED"].includes(currentStatus));
        const isCurrent = s.order === current && !done;
        const warn = !done && status !== undefined && ["REVISION_REQUIRED", "REJECTED"].includes(status) && (isCurrent || Boolean(st));
        const late = !done && status === "OVERDUE";
        return (
          <li key={s.code} aria-current={s.order === current ? "step" : undefined} className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", isCurrent && "bg-primary/60", warn && "bg-warning/15", late && "bg-error/10")}>
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
              done ? "border-success bg-success text-white" : late ? "border-error bg-error text-white" : warn ? "border-warning bg-warning text-white" : isCurrent ? "border-accent bg-card text-accent" : "border-border bg-card text-muted")}>
              {done ? <Check className="size-3.5" /> : late ? <Clock className="size-3.5" /> : warn ? <AlertTriangle className="size-3.5" /> : s.order}
            </span>
            <span className="min-w-0">
              <span className={cn("block truncate text-xs", isCurrent ? "font-bold text-text" : done ? "text-text" : "text-muted")}>{s.name}</span>
              {(isCurrent || late || warn) && status && (
                <span className="block text-[10px] font-semibold text-muted">
                  {STATUS_LABELS[status]}{st?.deadline && !done ? ` · ${formatDate(st.deadline)}` : ""}
                </span>
              )}
              {done && st?.completed_at && <span className="block text-[10px] text-muted">{formatDate(st.completed_at)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
