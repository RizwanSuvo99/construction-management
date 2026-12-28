"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { asOptions, DOCUMENT_FILES, FileField, IMAGE_TYPES, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSection, FormSheet } from "@/components/forms/form-sheet";
import { PAYEE_TYPES, PAYMENT_METHODS } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { useOptions } from "@/hooks/use-options";
import { shiftDate, today } from "@/lib/dates";
import { files, isoDate, method, nonNegative, orUndefined, positive, required } from "@/lib/validation";
import { billTotal, expenseService } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";
import type { PayeeType } from "@/types";

const PAYMENT_CHOICES = [
  { value: "unpaid", label: "Unpaid" },
  { value: "partial", label: "Part paid" },
  { value: "paid", label: "Paid in full" },
];

const schema = z
  .object({
    projectId: required("Choose a project"),
    categoryId: required("Choose a category"),
    title: required("Enter a title for this bill"),
    description: z.string(),
    payeeType: z.custom<PayeeType>(),
    supplierId: z.string(),
    employeeId: z.string(),
    payeeName: z.string(),
    materialId: z.string(),
    itemName: z.string(),
    quantity: positive("Enter a quantity above 0"),
    unit: required("Choose a unit"),
    unitPrice: positive("Enter a price above 0"),
    date: isoDate(),
    dueDate: z.string(),
    voucherNumber: z.string(),
    voucher: files,
    images: files,
    paymentStatus: z.enum(["unpaid", "partial", "paid"]),
    paidAmount: nonNegative().optional(),
    method,
    reference: z.string(),
    notes: z.string(),
    /** Already paid when editing; the payment fields then do not apply. */
    settled: z.number(),
    editing: z.boolean(),
  })
  .superRefine((value, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    const total = billTotal(value.quantity, value.unitPrice);
    if (value.payeeType === "supplier" && !value.supplierId) issue("supplierId", "Choose a supplier");
    if (value.payeeType === "laborer" && !value.employeeId) issue("employeeId", "Choose a worker");
    if ((value.payeeType === "contractor" || value.payeeType === "other") && !value.payeeName.trim()) issue("payeeName", "Enter who is being paid");
    if (value.dueDate && value.dueDate < value.date) issue("dueDate", "The due date is before the bill date");
    if (value.editing) {
      if (total < value.settled) issue("unitPrice", "The total is less than what has already been paid");
    } else if (value.paymentStatus === "partial") {
      if (!value.paidAmount) issue("paidAmount", "Enter how much was paid");
      else if (value.paidAmount >= total) issue("paidAmount", "Must be less than the total. Choose Paid in full instead");
    }
  });

type Values = z.infer<typeof schema>;

export function ExpenseForm({ expense, projectId, categoryId, materialId, supplierId }: ModalProps["expense"]) {
  const { books, settings, fmt } = useApp();
  const options = useOptions();
  const { pending, run } = useAction();
  const startingMaterial = materialId ? books.materials.get(materialId) : undefined;
  const settled = expense ? (books.billById.get(expense.id)?.paid ?? 0) : 0;

  const { control, handleSubmit, setValue, getValues } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      projectId: expense?.projectId ?? projectId ?? "",
      categoryId: expense?.categoryId ?? categoryId ?? startingMaterial?.expenseCategoryId ?? "",
      title: expense?.title ?? "",
      description: expense?.description ?? "",
      payeeType: expense?.payeeType ?? "supplier",
      supplierId: expense?.supplierId ?? supplierId ?? "",
      employeeId: expense?.employeeId ?? "",
      payeeName: expense?.payeeName ?? "",
      materialId: expense?.materialId ?? materialId ?? "",
      itemName: expense?.itemName ?? startingMaterial?.name ?? "",
      quantity: expense?.quantity,
      unit: expense?.unit ?? startingMaterial?.unit ?? "",
      unitPrice: expense?.unitPrice,
      date: expense?.date ?? today(),
      dueDate: expense?.dueDate ?? "",
      voucherNumber: expense?.voucherNumber ?? "",
      voucher: expense?.voucher ? [expense.voucher] : [],
      images: expense?.images ?? [],
      paymentStatus: "unpaid",
      method: "Bank transfer",
      reference: "",
      notes: expense?.notes ?? "",
      settled,
      editing: !!expense,
    },
  });
  const [quantity, unitPrice, unit, payeeType, status, paidAmount, chosenCategory, chosenMaterial] = useWatch({
    control,
    name: ["quantity", "unitPrice", "unit", "payeeType", "paymentStatus", "paidAmount", "categoryId", "materialId"],
  });

  const total = quantity && unitPrice ? billTotal(quantity, unitPrice) : 0;
  const paid = expense ? settled : status === "paid" ? total : status === "partial" ? (paidAmount ?? 0) : 0;
  const parentId = books.categories.get(chosenCategory)?.parentId;
  const materials = options.materials.filter((option) => {
    const category = books.materials.get(option.value)?.expenseCategoryId;
    return !chosenCategory || category === chosenCategory || category === parentId || option.value === chosenMaterial;
  });

  const submit = handleSubmit(async (values) => {
    const input = {
      projectId: values.projectId,
      categoryId: values.categoryId,
      title: values.title,
      description: values.description.trim(),
      payeeType: values.payeeType,
      supplierId: values.payeeType === "supplier" ? values.supplierId : undefined,
      employeeId: values.payeeType === "laborer" ? values.employeeId : undefined,
      payeeName: values.payeeType === "contractor" || values.payeeType === "other" ? values.payeeName.trim() : undefined,
      materialId: orUndefined(values.materialId),
      itemName: values.itemName.trim(),
      quantity: values.quantity,
      unit: values.unit,
      unitPrice: values.unitPrice,
      date: values.date,
      dueDate: orUndefined(values.dueDate),
      voucherNumber: values.voucherNumber.trim(),
      voucher: values.voucher[0],
      images: values.images,
      notes: values.notes.trim(),
    };
    const first = paid > 0 ? { amount: paid, method: values.method, reference: values.reference.trim() } : undefined;
    const saved = await run(() => (expense ? expenseService.update(expense.id, input) : expenseService.create(input, first)), expense ? "Expense saved" : "Expense added");
    if (saved) closeModal();
  });

  return (
    <FormSheet wide title={expense ? `Edit ${expense.number}` : "Add expense"} description={expense ? undefined : "Record a bill, whether or not it has been paid yet."} submitLabel={expense ? "Save expense" : "Add expense"} pending={pending} onSubmit={submit}>
      <FormSection title="Bill">
        <SelectField control={control} name="projectId" label="Project" options={options.openProjects} placeholder="Choose a project" />
        <SelectField
          control={control}
          name="categoryId"
          label="Expense category"
          options={options.activeCategories}
          placeholder="Choose a category"
          onSelect={(value) => {
            // A material from another category no longer fits this bill.
            const material = books.materials.get(getValues("materialId"));
            const parent = books.categories.get(value)?.parentId;
            if (material && material.expenseCategoryId !== value && material.expenseCategoryId !== parent) setValue("materialId", "");
          }}
        />
        <TextField control={control} name="title" label="Expense title" placeholder="e.g. Rod purchase, second slab" className="sm:col-span-2" />
        <TextareaField control={control} name="description" label="Description" optional rows={2} className="sm:col-span-2" />
        <SelectField control={control} name="payeeType" label="Paid to" options={PAYEE_TYPES} />
        {payeeType === "supplier" && <SelectField control={control} name="supplierId" label="Supplier" options={options.suppliers} placeholder="Choose a supplier" />}
        {payeeType === "laborer" && <SelectField control={control} name="employeeId" label="Worker" options={options.employees} placeholder="Choose a worker" />}
        {(payeeType === "contractor" || payeeType === "other") && <TextField control={control} name="payeeName" label={payeeType === "contractor" ? "Contractor name" : "Payee name"} />}
      </FormSection>

      <FormSection title="Item and amount">
        <SelectField
          control={control}
          name="materialId"
          label="Stock material"
          optional
          clearable
          options={materials}
          placeholder="Not a stocked item"
          hint="Choosing one adds the quantity to this project's stock."
          onSelect={(value) => {
            const material = books.materials.get(value);
            if (!material) return;
            setValue("itemName", material.name);
            setValue("unit", material.unit, { shouldValidate: true });
            if (!getValues("categoryId")) setValue("categoryId", material.expenseCategoryId, { shouldValidate: true });
          }}
        />
        <TextField control={control} name="itemName" label="Material or product name" optional />
        <NumberField control={control} name="quantity" label="Quantity" />
        <SelectField control={control} name="unit" label="Unit" options={asOptions([...new Set([...settings.units, ...(unit ? [unit] : [])])])} placeholder="Choose a unit" disabled={!!chosenMaterial} />
        <NumberField control={control} name="unitPrice" label="Unit price" suffix={settings.currency.code} />
        <div className="grid content-start gap-1.5">
          <span className="text-[0.8125rem] leading-snug font-medium">Total amount</span>
          <output className="num flex h-8 items-center rounded-lg bg-muted px-2.5 font-semibold" aria-live="polite">
            {fmt.money(total)}
          </output>
          <span className="text-xs text-muted-foreground">Quantity × unit price</span>
        </div>
      </FormSection>

      <FormSection title="Payment" description={expense ? "Payments are recorded separately, so the history stays intact." : undefined}>
        {!expense && (
          <>
            <SelectField control={control} name="paymentStatus" label="Payment status" options={PAYMENT_CHOICES} />
            {status !== "unpaid" && <SelectField control={control} name="method" label="Payment method" options={asOptions(PAYMENT_METHODS)} />}
            {status === "partial" && <NumberField control={control} name="paidAmount" label="Paid amount" suffix={settings.currency.code} />}
            {status !== "unpaid" && <TextField control={control} name="reference" label="Payment reference" optional placeholder="Cheque or transaction no." />}
          </>
        )}
        <dl className="num grid grid-cols-3 divide-x rounded-md border bg-muted/50 text-[0.8125rem] sm:col-span-2" aria-live="polite">
          {[
            ["Total", total],
            ["Paid", paid],
            ["Due", Math.max(0, total - paid)],
          ].map(([label, value]) => (
            <div key={label} className="px-3 py-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-semibold">{fmt.money(Number(value))}</dd>
            </div>
          ))}
        </dl>
      </FormSection>

      <FormSection title="Dates and voucher">
        <TextField control={control} name="date" label="Expense date" type="date" />
        <TextField control={control} name="dueDate" label="Payment due by" type="date" optional min={shiftDate(today(), -3650)} hint="Used for reminders while money is owed." />
        <TextField control={control} name="voucherNumber" label="Voucher number" optional className="sm:col-span-2" />
        <FileField control={control} name="voucher" label="Voucher image or PDF" optional accept={DOCUMENT_FILES} prompt="Choose or drop a voucher" />
        <FileField control={control} name="images" label="Additional images" optional multiple accept={IMAGE_TYPES} prompt="Choose or drop photos" />
        <TextareaField control={control} name="notes" label="Notes" optional rows={2} className="sm:col-span-2" />
      </FormSection>
    </FormSheet>
  );
}
