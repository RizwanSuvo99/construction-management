"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { asOptions, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { DetailList } from "@/components/shared/page";
import { PAYMENT_METHODS } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { today } from "@/lib/dates";
import { isoDate, method, positive, required } from "@/lib/validation";
import { financeService } from "@/services";
import { t } from "@/i18n";
import { closeModal, type ModalProps } from "@/store/modal-store";

export function PaymentForm({ billId }: ModalProps["payment"]) {
  const { books, settings, fmt } = useApp();
  const { pending, run } = useAction();
  const schema = useMemo(
    () =>
      z
        .object({
          expenseId: required(t("Choose a bill")),
          amount: positive(t("Enter an amount above 0")),
          date: isoDate(),
          method,
          reference: z.string(),
          notes: z.string(),
        })
        .superRefine((value, context) => {
          const due = books.billById.get(value.expenseId)?.due ?? 0;
          if (value.amount > due) context.addIssue({ code: "custom", path: ["amount"], message: t("Only {0} is due on this bill", fmt.money(due)) });
        }),
    [books, fmt],
  );
  type Values = z.infer<typeof schema>;
  const { control, handleSubmit, setValue } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { expenseId: billId ?? "", amount: billId ? books.billById.get(billId)?.due : undefined, date: today(), method: "Bank transfer", reference: "", notes: "" },
  });
  const [expenseId, amount] = useWatch({ control, name: ["expenseId", "amount"] });
  const bill = books.billById.get(expenseId);

  const submit = handleSubmit(async (values) => {
    if (await run(() => financeService.addPayment(values), t("Payment recorded"))) closeModal();
  });

  return (
    <FormSheet title={t("Record payment")} description={t("Pay a bill in full or in part. Each payment stays in the bill's history.")} submitLabel={t("Record payment")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          control={control}
          name="expenseId"
          label={t("Bill")}
          className="sm:col-span-2"
          placeholder={t("Choose an unpaid bill")}
          options={books.bills.filter((item) => item.due > 0 || item.id === billId).map((item) => ({ value: item.id, label: `${item.payee}: ${item.title}`, hint: t("{0} due, {1}", fmt.money(item.due), item.project.name) }))}
          onSelect={(value) => setValue("amount", books.billById.get(value)?.due ?? 0, { shouldValidate: true })}
        />
        {bill && (
          <div className="rounded-md border bg-muted/50 px-3 py-2.5 sm:col-span-2">
            <DetailList
              columns={3}
              items={[
                { label: t("Bill total"), value: fmt.money(bill.amount) },
                { label: t("Paid so far"), value: fmt.money(bill.paid) },
                { label: t("Due after this payment"), value: fmt.money(Math.max(0, bill.due - (amount || 0))) },
              ]}
            />
          </div>
        )}
        <NumberField control={control} name="amount" label={t("Payment amount")} suffix={settings.currency.code} />
        <TextField control={control} name="date" label={t("Payment date")} type="date" />
        <SelectField control={control} name="method" label={t("Payment method")} options={asOptions(PAYMENT_METHODS)} />
        <TextField control={control} name="reference" label={t("Transaction reference")} optional />
        <TextareaField control={control} name="notes" label={t("Notes")} optional className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
