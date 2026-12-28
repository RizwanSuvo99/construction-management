"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { asOptions, DOCUMENT_FILES, FileField, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { PAYMENT_METHODS } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { useOptions } from "@/hooks/use-options";
import { today } from "@/lib/dates";
import { files, isoDate, method, positive, required } from "@/lib/validation";
import { financeService } from "@/services";
import { t } from "@/i18n";
import { closeModal, type ModalProps } from "@/store/modal-store";

const schema = z.object({
  projectId: required(t("Choose a project")),
  purpose: z.enum(["land", "construction"]),
  source: required(t("Enter where the money came from")),
  amount: positive(t("Enter an amount above 0")),
  date: isoDate(),
  method,
  reference: z.string(),
  document: files,
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function InvestmentForm({ investment, projectId }: ModalProps["investment"]) {
  const { settings } = useApp();
  const options = useOptions();
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      projectId: investment?.projectId ?? projectId ?? "",
      purpose: investment?.purpose ?? "construction",
      source: investment?.source ?? "",
      amount: investment?.amount,
      date: investment?.date ?? today(),
      method: investment?.method ?? "Bank transfer",
      reference: investment?.reference ?? "",
      document: investment?.document ? [investment.document] : [],
      notes: investment?.notes ?? "",
    },
  });
  const submit = handleSubmit(async ({ document, ...values }) => {
    if (await run(() => financeService.saveInvestment({ ...values, document: document[0] }, investment?.id), investment ? t("Investment saved") : t("Investment recorded"))) closeModal();
  });

  return (
    <FormSheet title={investment ? t("Edit {0}", investment.number) : t("Record investment")} description={t("Money put into a project. This raises available funds; it is not an expense.")} submitLabel={investment ? t("Save investment") : t("Record investment")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField control={control} name="projectId" label={t("Project")} options={options.openProjects} placeholder={t("Choose a project")} className="sm:col-span-2" />
        <TextField control={control} name="source" label={t("Investment source")} placeholder={t("Partner, bank or booking advance")} />
        <SelectField control={control} name="purpose" label={t("Meant for")} options={[{ value: "land", label: t("Land") }, { value: "construction", label: t("Construction") }]} />
        <NumberField control={control} name="amount" label={t("Amount")} suffix={settings.currency.code} />
        <TextField control={control} name="date" label={t("Investment date")} type="date" />
        <SelectField control={control} name="method" label={t("Payment method")} options={asOptions(PAYMENT_METHODS)} />
        <TextField control={control} name="reference" label={t("Reference number")} optional />
        <FileField control={control} name="document" label={t("Supporting document")} optional accept={DOCUMENT_FILES} prompt={t("Choose or drop a file")} className="sm:col-span-2" />
        <TextareaField control={control} name="notes" label={t("Notes")} optional className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
