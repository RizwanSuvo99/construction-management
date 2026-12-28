import { AlertTriangle, CheckCircle2, Circle, CircleDashed, CircleDot, CirclePause, Clock, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Bill } from "@/lib/books";
import { t } from "@/i18n";
import type { AttendanceStatus, EmploymentStatus, ProjectStatus, StageStatus } from "@/types";

export type Tone = "positive" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<Tone, string> = {
  positive: "bg-positive-soft text-positive",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-muted text-muted-foreground",
};

export function Status({ tone, icon: Icon, children, className }: { tone: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", TONES[tone], className)}>
      {Icon && <Icon className="size-3" strokeWidth={2.25} aria-hidden />}
      {children}
    </span>
  );
}

type Look = { tone: Tone; icon: LucideIcon; label: string };

const PROJECT: Record<ProjectStatus, Look> = {
  planning: { tone: "info", icon: CircleDashed, label: t("Planning") },
  active: { tone: "positive", icon: CircleDot, label: t("Active") },
  "on-hold": { tone: "warning", icon: CirclePause, label: t("On hold") },
  completed: { tone: "neutral", icon: CheckCircle2, label: t("Completed") },
};

const STAGE: Record<StageStatus, Look> = {
  "not-started": { tone: "neutral", icon: Circle, label: t("Not started") },
  "in-progress": { tone: "info", icon: CircleDot, label: t("In progress") },
  completed: { tone: "positive", icon: CheckCircle2, label: t("Completed") },
  delayed: { tone: "danger", icon: AlertTriangle, label: t("Behind schedule") },
};

const EMPLOYMENT: Record<EmploymentStatus, Look> = {
  active: { tone: "positive", icon: CircleDot, label: t("Active") },
  "on-leave": { tone: "warning", icon: CirclePause, label: t("On leave") },
  inactive: { tone: "neutral", icon: Circle, label: t("Inactive") },
};

export const ATTENDANCE: Record<AttendanceStatus, Look> = {
  present: { tone: "positive", icon: CheckCircle2, label: t("Present") },
  "half-day": { tone: "info", icon: Clock, label: t("Half day") },
  absent: { tone: "danger", icon: AlertTriangle, label: t("Absent") },
  leave: { tone: "warning", icon: CirclePause, label: t("Leave") },
};

const render = ({ tone, icon, label }: Look) => (
  <Status tone={tone} icon={icon}>
    {label}
  </Status>
);

export const ProjectStatusBadge = ({ status }: { status: ProjectStatus }) => render(PROJECT[status]);
export const StageStatusBadge = ({ status }: { status: StageStatus }) => render(STAGE[status]);
export const EmploymentBadge = ({ status }: { status: EmploymentStatus }) => render(EMPLOYMENT[status]);

export const projectStatusLabel = (status: ProjectStatus) => PROJECT[status].label;
export const employmentLabel = (status: EmploymentStatus) => EMPLOYMENT[status].label;

export const billStatusLabel = (bill: Pick<Bill, "status" | "overdue">) =>
  bill.overdue ? t("Overdue") : { paid: t("Paid"), partial: t("Part paid"), unpaid: t("Unpaid") }[bill.status];

export function BillStatusBadge({ bill }: { bill: Pick<Bill, "status" | "overdue"> }) {
  const label = billStatusLabel(bill);
  if (bill.overdue) return render({ tone: "danger", icon: AlertTriangle, label });
  if (bill.status === "paid") return render({ tone: "positive", icon: CheckCircle2, label });
  return render({ tone: "warning", icon: bill.status === "partial" ? CircleDot : Clock, label });
}
