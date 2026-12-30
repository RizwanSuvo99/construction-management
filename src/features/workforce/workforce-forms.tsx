"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { startOfMonth } from "date-fns";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { asOptions, FileField, IMAGE_TYPES, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { DESIGNATIONS, PAYMENT_METHODS } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { useOptions } from "@/hooks/use-options";
import { sum } from "@/lib/books";
import { toISODate, today } from "@/lib/dates";
import { files, isoDate, method, nonNegative, orUndefined, phone, positive, quantity, required } from "@/lib/validation";
import { employeeService } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";
import { t } from "@/i18n";
import type { AttendanceRecord, Designation, EmploymentStatus, WageType } from "@/types";

const employeeSchema = z.object({
  name: required(t("Enter a name")),
  phone,
  address: required(t("Enter an address")),
  designation: z.custom<Designation>((value) => !!value, t("Choose a designation")),
  projectId: z.string(),
  joiningDate: isoDate(),
  wageType: z.custom<WageType>(),
  wage: positive(t("Enter a salary or wage above 0")),
  status: z.custom<EmploymentStatus>(),
  photo: files,
});
type EmployeeValues = z.infer<typeof employeeSchema>;

export function EmployeeForm({ employee, projectId }: ModalProps["employee"]) {
  const { settings } = useApp();
  const options = useOptions();
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<EmployeeValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      name: employee?.name ?? "",
      phone: employee?.phone ?? "",
      address: employee?.address ?? "",
      designation: employee?.designation,
      projectId: employee?.projectId ?? projectId ?? "",
      joiningDate: employee?.joiningDate ?? today(),
      wageType: employee?.wageType ?? "daily",
      wage: employee?.wage,
      status: employee?.status ?? "active",
      photo: employee?.photo ? [employee.photo] : [],
    },
  });
  const wageType = useWatch({ control, name: "wageType" });
  const submit = handleSubmit(async ({ photo, projectId: assigned, ...values }) => {
    const input = { ...values, projectId: orUndefined(assigned), photo: photo[0] };
    if (await run(() => employeeService.save(input, employee?.id), employee ? t("Employee saved") : t("Employee added"))) closeModal();
  });
  return (
    <FormSheet title={employee ? t("Edit {0}", employee.name) : t("Add employee")} description={employee ? t("Employee ID {0}", employee.code) : t("The employee ID is assigned when you save.")} submitLabel={employee ? t("Save employee") : t("Add employee")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField control={control} name="name" label={t("Employee name")} />
        <TextField control={control} name="phone" label={t("Phone number")} type="tel" placeholder="01711-000000" />
        <TextareaField control={control} name="address" label={t("Address")} rows={2} className="sm:col-span-2" />
        <SelectField control={control} name="designation" label={t("Designation")} options={asOptions(DESIGNATIONS)} />
        <SelectField control={control} name="projectId" label={t("Assigned project")} optional clearable placeholder={t("Not assigned")} options={options.openProjects} />
        <SelectField control={control} name="wageType" label={t("Paid")} options={[{ value: "daily", label: t("Daily wage") }, { value: "monthly", label: t("Monthly salary") }]} />
        <NumberField control={control} name="wage" label={wageType === "monthly" ? t("Salary per month") : t("Wage per day")} suffix={settings.currency.code} />
        <TextField control={control} name="joiningDate" label={t("Joining date")} type="date" />
        <SelectField control={control} name="status" label={t("Employment status")} options={[{ value: "active", label: t("Active") }, { value: "on-leave", label: t("On leave") }, { value: "inactive", label: t("Inactive") }]} />
        <FileField control={control} name="photo" label={t("Profile photo")} optional accept={IMAGE_TYPES} prompt={t("Choose or drop a photo")} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}

/** Present counts as a day, a half day as half. */
export const daysWorked = (records: AttendanceRecord[]) => sum(records, (record) => (record.status === "present" ? 1 : record.status === "half-day" ? 0.5 : 0));

const wageSchema = z
  .object({
    employeeId: required(t("Choose a person")),
    projectId: required(t("Choose the project that bears the cost")),
    units: quantity(t("Enter a number above 0")),
    rate: positive(t("Enter a rate above 0")),
    paidAmount: nonNegative(),
    method,
    date: isoDate(),
    notes: z.string(),
  })
  .refine((value) => value.paidAmount <= value.units * value.rate, { path: ["paidAmount"], message: t("More than the total wage") });
type WageValues = z.infer<typeof wageSchema>;

export function WageForm({ employeeId, projectId }: ModalProps["wage"]) {
  const { db, books, settings, fmt } = useApp();
  const options = useOptions();
  const { pending, run } = useAction();

  const startFor = (id: string) => {
    const person = books.employees.get(id);
    const monthStart = toISODate(startOfMonth(new Date()));
    const worked = daysWorked(db.attendance.filter((row) => row.employeeId === id && row.date >= monthStart));
    const units = person?.wageType === "monthly" ? 1 : worked || undefined;
    return { project: person?.projectId ?? "", units, rate: person?.wage, paid: units && person ? units * person.wage : 0 };
  };
  const start = employeeId ? startFor(employeeId) : undefined;
  const { control, handleSubmit, setValue } = useForm<WageValues>({
    resolver: zodResolver(wageSchema),
    defaultValues: { employeeId: employeeId ?? "", projectId: projectId ?? start?.project ?? "", units: start?.units, rate: start?.rate, paidAmount: start?.paid ?? 0, method: "Cash", date: today(), notes: "" },
  });
  const [chosen, units, rate, paid] = useWatch({ control, name: ["employeeId", "units", "rate", "paidAmount"] });
  const monthly = books.employees.get(chosen)?.wageType === "monthly";
  const total = (units || 0) * (rate || 0);

  const submit = handleSubmit(async (values) => {
    if (await run(() => employeeService.recordWage(values), t("Wages recorded"))) closeModal();
  });

  return (
    <FormSheet title={t("Record wages")} description={t("Saved as a Labor expense on the project, so it is counted once in every report.")} submitLabel={t("Record wages")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          control={control}
          name="employeeId"
          label={t("Person")}
          options={options.employees}
          className="sm:col-span-2"
          onSelect={(id) => {
            const next = startFor(id);
            if (next.project) setValue("projectId", next.project, { shouldValidate: true });
            if (next.units) setValue("units", next.units);
            if (next.rate) setValue("rate", next.rate);
            setValue("paidAmount", next.paid);
          }}
        />
        <SelectField control={control} name="projectId" label={t("Project")} options={options.openProjects} className="sm:col-span-2" />
        <NumberField control={control} name="units" label={monthly ? t("Months") : t("Days worked")} hint={monthly ? undefined : t("Filled from this month's attendance.")} />
        <NumberField control={control} name="rate" label={monthly ? t("Salary per month") : t("Wage per day")} suffix={settings.currency.code} />
        <NumberField control={control} name="paidAmount" label={t("Paid now")} suffix={settings.currency.code} />
        <SelectField control={control} name="method" label={t("Payment method")} options={asOptions(PAYMENT_METHODS)} />
        <TextField control={control} name="date" label={t("Date")} type="date" />
        <p className="num self-end rounded-md border bg-muted/50 px-3 py-2 text-[0.8125rem]" aria-live="polite">
          {t("Total")}: <strong>{fmt.money(total)}</strong>, {t("due")}: <strong>{fmt.money(Math.max(0, total - (paid || 0)))}</strong>
        </p>
        <TextareaField control={control} name="notes" label={t("Notes")} optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
