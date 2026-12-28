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
import { closeModal, type ModalProps } from "@/store/modal-store";

export function PaymentForm({ billId }: ModalProps["payment"]) {
  const { books, settings, fmt } = useApp();
  const { pending, run } = useAction();
  const schema = useMemo(
    () =>
      z
        .object({
          expenseId: required("Choose a bill"),
          amount: positive("Enter an amount above 0"),
          date: isoDate(),
          method,
          reference: z.string(),
          notes: z.string(),
        })
        .superRefine((value, context) => {
          const due = books.billById.get(value.expenseId)?.due ?? 0;
          if (value.amount > due) context.addIssue({ code: "custom", path: ["amount"], message: `Only ${fmt.money(due)} is due on this bill` });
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
    if (await run(() => financeService.addPayment(values), "Payment recorded")) closeModal();
  });

  return (
    <FormSheet title="Record payment" description="Pay a bill in full or in part. Each payment stays in the bill's history." submitLabel="Record payment" pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          control={control}
          name="expenseId"
          label="Bill"
          className="sm:col-span-2"
          placeholder="Choose an unpaid bill"
          options={books.bills.filter((item) => item.due > 0 || item.id === billId).map((item) => ({ value: item.id, label: `${item.payee}: ${item.title}`, hint: `${fmt.money(item.due)} due, ${item.project.name}` }))}
          onSelect={(value) => setValue("amount", books.billById.get(value)?.due ?? 0, { shouldValidate: true })}
        />
        {bill && (
          <div className="rounded-md border bg-muted/50 px-3 py-2.5 sm:col-span-2">
            <DetailList
              columns={3}
              items={[
                { label: "Bill total", value: fmt.money(bill.amount) },
                { label: "Paid so far", value: fmt.money(bill.paid) },
                { label: "Due after this payment", value: fmt.money(Math.max(0, bill.due - (amount || 0))) },
              ]}
            />
          </div>
        )}
        <NumberField control={control} name="amount" label="Payment amount" suffix={settings.currency.code} />
        <TextField control={control} name="date" label="Payment date" type="date" />
        <SelectField control={control} name="method" label="Payment method" options={asOptions(PAYMENT_METHODS)} />
        <TextField control={control} name="reference" label="Transaction reference" optional />
        <TextareaField control={control} name="notes" label="Notes" optional className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
