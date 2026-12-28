"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FileField, IMAGE_TYPES, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { today } from "@/lib/dates";
import { files, isoDate, orUndefined, required } from "@/lib/validation";
import { projectService, stageStatus } from "@/services";
import { t } from "@/i18n";
import { closeModal, type ModalProps } from "@/store/modal-store";

const percentage = z.number({ error: t("Enter 0 to 100") }).min(0, t("Enter 0 to 100")).max(100, t("Enter 0 to 100"));

const progressSchema = z.object({
  stageId: required(t("Choose a stage")),
  percent: percentage,
  date: isoDate(),
  notes: required(t("Describe what was done")),
  photos: files,
});
type ProgressValues = z.infer<typeof progressSchema>;

export function ProgressForm({ projectId, stageId }: ModalProps["progress"]) {
  const { books } = useApp();
  const { pending, run } = useAction();
  const stages = books.figures.get(projectId)?.stages ?? [];
  const first = stages.find((stage) => stage.id === stageId) ?? stages.find((stage) => stage.percent < 100);
  const { control, handleSubmit, setValue } = useForm<ProgressValues>({
    resolver: zodResolver(progressSchema),
    defaultValues: { stageId: first?.id ?? "", percent: first?.percent, date: today(), notes: "", photos: [] },
  });
  const submit = handleSubmit(async (values) => {
    if (await run(() => projectService.addProgress({ ...values, projectId }), t("Progress recorded"))) closeModal();
  });
  return (
    <FormSheet title={t("Add progress update")} description={books.projects.get(projectId)?.name} submitLabel={t("Add update")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField control={control} name="stageId" label={t("Stage")} className="sm:col-span-2" options={stages.map((stage) => ({ value: stage.id, label: stage.name, hint: t("{0}% complete", stage.percent) }))} onSelect={(id) => setValue("percent", stages.find((stage) => stage.id === id)?.percent ?? 0)} />
        <NumberField control={control} name="percent" label={t("Stage now complete")} suffix="%" />
        <TextField control={control} name="date" label={t("Date")} type="date" max={today()} />
        <TextareaField control={control} name="notes" label={t("What was done")} className="sm:col-span-2" />
        <FileField control={control} name="photos" label={t("Site photos")} optional multiple accept={IMAGE_TYPES} prompt={t("Choose or drop photos")} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}

const stageSchema = z
  .object({ startDate: z.string(), expectedEndDate: z.string(), actualEndDate: z.string(), percent: percentage, description: z.string() })
  .superRefine((value, context) => {
    for (const key of ["expectedEndDate", "actualEndDate"] as const) {
      if (value.startDate && value[key] && value[key] < value.startDate) context.addIssue({ code: "custom", path: [key], message: t("Before the start date") });
    }
  });
type StageValues = z.infer<typeof stageSchema>;

export function StageForm({ stage }: ModalProps["stage"]) {
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<StageValues>({
    resolver: zodResolver(stageSchema),
    defaultValues: { startDate: stage.startDate ?? "", expectedEndDate: stage.expectedEndDate ?? "", actualEndDate: stage.actualEndDate ?? "", percent: stage.percent, description: stage.description },
  });
  const submit = handleSubmit(async (values) => {
    const expectedEndDate = orUndefined(values.expectedEndDate);
    const input = {
      startDate: orUndefined(values.startDate),
      expectedEndDate,
      actualEndDate: values.percent >= 100 ? (orUndefined(values.actualEndDate) ?? today()) : undefined,
      percent: values.percent,
      status: stageStatus(values.percent, expectedEndDate),
      description: values.description.trim(),
    };
    if (await run(() => projectService.updateStage(stage.id, input), t("Stage saved"))) closeModal();
  });
  return (
    <FormSheet title={t("Edit {0}", stage.name)} submitLabel={t("Save stage")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField control={control} name="startDate" label={t("Start date")} type="date" optional />
        <TextField control={control} name="expectedEndDate" label={t("Expected end date")} type="date" optional />
        <NumberField control={control} name="percent" label={t("Completion")} suffix="%" hint={t("The status follows from this and the dates.")} />
        <TextField control={control} name="actualEndDate" label={t("Actual end date")} type="date" optional hint={t("Kept only at 100%.")} />
        <TextareaField control={control} name="description" label={t("Description and notes")} optional className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
