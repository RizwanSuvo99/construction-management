"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { useAction } from "@/hooks/use-action";
import { optionalEmail, phone, required } from "@/lib/validation";
import { supplierService } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";

const schema = z.object({
  name: required("Enter the owner's name"),
  company: required("Enter the company name"),
  phone,
  email: optionalEmail,
  address: required("Enter an address"),
  businessType: required("Enter what they supply"),
  contactPerson: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function SupplierForm({ supplier }: ModalProps["supplier"]) {
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: supplier ?? { name: "", company: "", phone: "", email: "", address: "", businessType: "", contactPerson: "", notes: "" },
  });
  const submit = handleSubmit(async (values) => {
    if (await run(() => supplierService.save(values, supplier?.id), supplier ? "Supplier saved" : "Supplier added")) closeModal();
  });
  return (
    <FormSheet title={supplier ? `Edit ${supplier.company}` : "Add supplier"} submitLabel={supplier ? "Save supplier" : "Add supplier"} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField control={control} name="company" label="Company name" />
        <TextField control={control} name="name" label="Supplier name" hint="Owner or proprietor" />
        <TextField control={control} name="phone" label="Phone number" type="tel" placeholder="01711-000000" />
        <TextField control={control} name="email" label="Email" type="email" optional />
        <TextField control={control} name="businessType" label="Business type" placeholder="e.g. Rod & steel" />
        <TextField control={control} name="contactPerson" label="Contact person" optional />
        <TextareaField control={control} name="address" label="Address" rows={2} className="sm:col-span-2" />
        <TextareaField control={control} name="notes" label="Notes" optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
