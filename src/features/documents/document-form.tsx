"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { asOptions, DOCUMENT_FILES, FileField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { DOCUMENT_TYPES } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useOptions } from "@/hooks/use-options";
import { today } from "@/lib/dates";
import { files, isoDate, required } from "@/lib/validation";
import { documentService } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";
import { t } from "@/i18n";
import type { DocumentType } from "@/types";

const schema = z.object({
  title: required(t("Enter a title")),
  type: z.custom<DocumentType>((value) => !!value, t("Choose a document type")),
  projectId: required(t("Choose a project")),
  uploadedAt: isoDate(),
  file: files.refine((value) => value.length > 0, t("Choose a file")),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function DocumentForm({ document, projectId }: ModalProps["document"]) {
  const options = useOptions();
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: document?.title ?? "",
      type: document?.type,
      projectId: document?.projectId ?? projectId ?? "",
      uploadedAt: document?.uploadedAt ?? today(),
      file: document ? [document.file] : [],
      notes: document?.notes ?? "",
    },
  });
  const submit = handleSubmit(async ({ file, ...values }) => {
    const input = { ...values, file: file[0], expenseId: document?.expenseId };
    if (await run(() => documentService.save(input, document?.id), document ? t("Document saved") : t("Document uploaded"))) closeModal();
  });
  return (
    <FormSheet title={document ? t("Edit document") : t("Upload document")} submitLabel={document ? t("Save document") : t("Upload document")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FileField control={control} name="file" label={t("File")} accept={DOCUMENT_FILES} prompt={t("Choose or drop a PDF or image, up to 15 MB")} className="sm:col-span-2" />
        <TextField control={control} name="title" label={t("Title")} className="sm:col-span-2" />
        <SelectField control={control} name="type" label={t("Document category")} options={asOptions(DOCUMENT_TYPES)} />
        <TextField control={control} name="uploadedAt" label={t("Upload date")} type="date" />
        <SelectField control={control} name="projectId" label={t("Project")} options={options.projects} className="sm:col-span-2" />
        <TextareaField control={control} name="notes" label={t("Notes")} optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
