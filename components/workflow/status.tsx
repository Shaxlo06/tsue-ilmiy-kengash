import type { WorkflowStatus } from "@/types/domain";
import { Badge } from "@/components/ui/badge";

export const STATUS_LABELS: Record<WorkflowStatus, string> = {
  NOT_STARTED: "Boshlanmagan", DRAFT: "Qoralama", SUBMITTED: "Topshirilgan", UNDER_REVIEW: "Tekshirilmoqda",
  REVISION_REQUIRED: "Qayta ishlash talab etiladi", RESUBMITTED: "Qayta topshirilgan", APPROVED: "Tasdiqlangan",
  REJECTED: "Rad etilgan", SCHEDULED: "Rejalashtirilgan", IN_PROGRESS: "Jarayonda", COMPLETED: "Yakunlangan",
  OVERDUE: "Muddati o‘tgan", ARCHIVED: "Arxivlangan",
};

const TONE: Record<WorkflowStatus, "neutral" | "green" | "success" | "warning" | "error" | "info"> = {
  NOT_STARTED: "neutral", DRAFT: "neutral", SUBMITTED: "info", UNDER_REVIEW: "info", REVISION_REQUIRED: "warning",
  RESUBMITTED: "info", APPROVED: "success", REJECTED: "error", SCHEDULED: "green", IN_PROGRESS: "green",
  COMPLETED: "success", OVERDUE: "error", ARCHIVED: "neutral",
};

export function StatusBadge({ status }: { status: WorkflowStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_LABELS[status]}</Badge>;
}
