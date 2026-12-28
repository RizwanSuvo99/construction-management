import { percent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import type { ProjectStage } from "@/types";

/** Ten segments, one per construction stage, each filled by how much of it is built. */
export function StageStrip({ stages, className }: { stages: ProjectStage[]; className?: string }) {
  const done = stages.filter((stage) => stage.percent >= 100).length;
  return (
    <div className={cn("flex h-2 w-full gap-0.5", className)} role="img" aria-label={t("{0} of {1} stages complete", done, stages.length)}>
      {stages.map((stage) => (
        <span key={stage.id} title={`${stage.name}: ${percent(stage.percent)}`} className="relative flex-1 overflow-hidden rounded-[1px] bg-track">
          <span className={cn("absolute inset-y-0 left-0", stage.status === "delayed" ? "bg-chart-2" : "bg-chart-1")} style={{ width: `${stage.percent}%` }} />
        </span>
      ))}
    </div>
  );
}

/** Budget spent, with a tick at physical progress: a bar past its tick is spending ahead of the work, and turns amber from 85%. */
export function BudgetMeter({ used, progress, className }: { used: number; progress?: number; className?: string }) {
  const label = progress === undefined ? t("{0}% of budget spent", Math.round(used)) : t("{0}% of budget spent, {1}% built", Math.round(used), Math.round(progress));
  return (
    <div className={cn("relative h-2 w-full", className)} role="img" aria-label={label} title={label}>
      <div className="h-full overflow-hidden rounded-[1px] bg-track">
        <div className={cn("h-full", used > 100 ? "bg-chart-4" : used >= 85 && used > (progress ?? 0) ? "bg-chart-2" : "bg-chart-1")} style={{ width: `${Math.min(100, used)}%` }} />
      </div>
      {progress !== undefined && (
        <span className="absolute -inset-y-1 w-0.5 bg-foreground ring-1 ring-card" style={{ left: `calc(${Math.min(100, progress)}% - 1px)` }} />
      )}
    </div>
  );
}
