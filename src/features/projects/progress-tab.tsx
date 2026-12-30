"use client";

import { Camera, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { BuildingElevation } from "@/components/shared/building-elevation";
import { confirm } from "@/components/shared/confirm";
import { FilePreviewDialog } from "@/components/shared/file-preview";
import { EmptyState, Panel } from "@/components/shared/page";
import { StageStatusBadge } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import { percent, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { projectService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { Attachment, ProjectProgress, ProjectStage } from "@/types";
import { digits, t } from "@/i18n";
import { useProject } from "./workspace";

export function ProgressTab() {
  const { db, can } = useApp();
  const row = useProject();
  const { project, stages } = row;
  const updates = db.progress.filter((item) => item.projectId === project.id).sort((a, b) => b.date.localeCompare(a.date));
  const done = stages.filter((stage) => stage.percent >= 100).length;
  const editable = can("projects", "edit") && !project.archived;

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.35fr_1fr]">
      <Panel
        title={t("Construction stages")}
        description={t("{0} of {1} complete, {2} built overall. Heavier stages count for more.", done, stages.length, percent(row.progress))}
        action={editable && <Button onClick={() => openModal("progress", { projectId: project.id })}>{t("Add update")}</Button>}
      >
        <ol>
          {stages.map((stage, index) => (
            <StageRow key={stage.id} stage={stage} last={index === stages.length - 1} editable={editable} updates={updates.filter((item) => item.stageId === stage.id)} />
          ))}
        </ol>
      </Panel>
      <div className="grid grid-cols-1 gap-4">
        <div className="overflow-hidden rounded-md border">
          <BuildingElevation id={project.id} type={project.type} progress={row.progress} className="h-48" />
        </div>
        <Panel title={t("Site updates")} flush>
          {updates.length ? (
            <ul className="divide-y">
              {updates.map((item) => (
                <UpdateRow key={item.id} item={item} stage={stages.find((stage) => stage.id === item.stageId)} />
              ))}
            </ul>
          ) : (
            <EmptyState title={t("No site updates yet")} description={t("Add one with notes and photos to move a stage forward.")} />
          )}
        </Panel>
      </div>
    </div>
  );
}

function StageRow({ stage, last, editable, updates }: { stage: ProjectStage; last: boolean; editable: boolean; updates: ProjectProgress[] }) {
  const { fmt } = useApp();
  const photos = updates.reduce((count, item) => count + item.photos.length, 0);
  const color = stage.status === "delayed" ? "bg-chart-2" : "bg-chart-1";
  return (
    <li className="relative flex gap-4 pb-5 last:pb-0">
      {!last && <span aria-hidden className={cn("absolute top-6 bottom-0 left-[0.6875rem] w-0.5", stage.percent >= 100 ? "bg-chart-1" : "bg-border")} />}
      <span aria-hidden className={cn("num relative mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 bg-card text-[0.6875rem] font-semibold", stage.percent >= 100 ? "border-chart-1 bg-chart-1 text-background" : stage.percent > 0 ? "border-chart-1 text-chart-1" : "border-input text-muted-foreground")}>
        {digits(stage.order)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-medium">{stage.name}</h3>
          <StageStatusBadge status={stage.status} />
          {editable && (
            <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={t("Edit {0}", stage.name)} onClick={() => openModal("stage", { stage })}>
              <Pencil />
            </Button>
          )}
        </div>
        <div className="mt-1.5 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-track" role="progressbar" aria-label={stage.name} aria-valuenow={stage.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn("h-full", color)} style={{ width: `${stage.percent}%` }} />
          </div>
          <span className="num w-10 text-right text-[0.8125rem] font-medium">{percent(stage.percent)}</span>
        </div>
        <p className="num mt-1.5 text-[0.8125rem] text-muted-foreground">
          {stage.startDate ? t("{0} to {1}", fmt.date(stage.startDate), fmt.date(stage.actualEndDate ?? stage.expectedEndDate)) : t("Dates not set")}
          {stage.actualEndDate && stage.expectedEndDate && stage.actualEndDate !== stage.expectedEndDate && ` ${t("(planned {0})", fmt.date(stage.expectedEndDate))}`}
          {photos > 0 && `. ${plural(photos, "photo")}`}
        </p>
        {stage.description && <p className="mt-1 max-w-[65ch] text-[0.8125rem]">{stage.description}</p>}
      </div>
    </li>
  );
}

function UpdateRow({ item, stage }: { item: ProjectProgress; stage?: ProjectStage }) {
  const { books, can, fmt } = useApp();
  const [photo, setPhoto] = useState<Attachment | null>(null);
  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">
          {t("{0} at {1}%", stage?.name, item.percent)}
        </p>
        {can("projects", "delete") && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t("Delete update")}
            onClick={() => confirm({ title: t("Delete this update?"), description: t("The note and its photos are removed. The stage keeps its current percentage."), confirmLabel: t("Delete update"), success: t("Update deleted"), action: () => projectService.removeProgress(item.id) })}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      <p className="mt-0.5">{item.notes}</p>
      {item.photos.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {item.photos.map((file) => (
            <li key={file.id}>
              <button type="button" onClick={() => setPhoto(file)} aria-label={t("Open {0}", file.name)} className="flex size-16 items-center justify-center overflow-hidden rounded-sm border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
                {file.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed-in users only, so it cannot be optimised
                  <img src={file.url} alt="" className="size-full object-cover" />
                ) : (
                  <Camera className="size-5 text-muted-foreground" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="num mt-1.5 text-xs text-muted-foreground">
        {fmt.date(item.date)}, {books.users.get(item.authorId)?.name ?? t("Former user")}
      </p>
      {photo && <FilePreviewDialog open onOpenChange={() => setPhoto(null)} file={photo} title={t("{0} photo", stage?.name ?? t("Site"))} details={[[t("Date"), fmt.date(item.date)]]} />}
    </li>
  );
}
