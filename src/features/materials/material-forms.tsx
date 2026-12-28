"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { asOptions, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { MATERIAL_CATEGORIES } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { useOptions } from "@/hooks/use-options";
import { today } from "@/lib/dates";
import { isoDate, nonNegative, positive, required } from "@/lib/validation";
import { materialService, stockOnHand } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";

const materialSchema = z.object({
  name: required("Enter a material name"),
  category: required("Choose a material group"),
  unit: required("Choose a unit"),
  expenseCategoryId: required("Choose an expense category"),
  reorderLevel: nonNegative(),
  notes: z.string(),
});
type MaterialValues = z.infer<typeof materialSchema>;

export function MaterialForm({ material }: ModalProps["material"]) {
  const { settings, db } = useApp();
  const options = useOptions();
  const { pending, run } = useAction();
  const hasStock = !!material && db.inventory.some((row) => row.materialId === material.id);
  const { control, handleSubmit } = useForm<MaterialValues>({
    resolver: zodResolver(materialSchema),
    defaultValues: material ?? { name: "", category: "", unit: "", expenseCategoryId: "", reorderLevel: 0, notes: "" },
  });
  const submit = handleSubmit(async (values) => {
    if (await run(() => materialService.save(values, material?.id), material ? "Material saved" : "Material added")) closeModal();
  });
  return (
    <FormSheet title={material ? `Edit ${material.name}` : "Add material"} submitLabel={material ? "Save material" : "Add material"} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField control={control} name="name" label="Material name" className="sm:col-span-2" />
        <SelectField control={control} name="category" label="Category" options={asOptions([...new Set([...MATERIAL_CATEGORIES, ...db.materials.map((item) => item.category)])])} />
        <SelectField control={control} name="unit" label="Unit" options={asOptions(settings.units)} disabled={hasStock} hint={hasStock ? "Fixed, because stock is already recorded in this unit." : undefined} />
        <SelectField control={control} name="expenseCategoryId" label="Expense category" options={options.categories} hint="Where purchase bills are booked." />
        <NumberField control={control} name="reorderLevel" label="Low stock level" hint="Checked separately for each project." />
        <TextareaField control={control} name="notes" label="Notes" optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}

const stockSchema = z.object({
  projectId: required("Choose a project"),
  materialId: required("Choose a material"),
  direction: z.enum(["add", "remove"]),
  quantity: positive("Enter a quantity above 0"),
  date: isoDate(),
  note: z.string(),
});
type StockValues = z.infer<typeof stockSchema>;

export function StockForm({ type, materialId, projectId }: ModalProps["stock"]) {
  const { db, books, fmt } = useApp();
  const options = useOptions();
  const { pending, run } = useAction();
  const usage = type === "usage";
  const { control, handleSubmit, setValue } = useForm<StockValues>({
    resolver: zodResolver(stockSchema),
    defaultValues: { projectId: projectId ?? "", materialId: materialId ?? "", direction: "remove", date: today(), note: "" },
  });
  const [project, chosen, quantity, direction] = useWatch({ control, name: ["projectId", "materialId", "quantity", "direction"] });
  const material = books.materials.get(chosen);
  const unit = material?.unit.toLowerCase() ?? "";
  const onHand = project && chosen ? stockOnHand(chosen, project) : 0;
  const change = (quantity || 0) * (usage || direction === "remove" ? -1 : 1);
  // Only what the project actually holds can be used up.
  const held = new Set(db.inventory.filter((row) => row.projectId === project).map((row) => row.materialId));
  const materials = usage && project ? options.materials.filter((option) => held.has(option.value)) : options.materials;

  const submit = handleSubmit(async ({ direction: way, ...values }) => {
    const signed = usage ? values.quantity : way === "add" ? values.quantity : -values.quantity;
    const note = values.note.trim() || (usage ? "Issued to site" : "Stock count correction");
    if (await run(() => materialService.move({ ...values, note, quantity: signed, type }), usage ? "Material use recorded" : "Stock adjusted")) closeModal();
  });

  return (
    <FormSheet title={usage ? "Record material use" : "Adjust stock"} description={usage ? "Take material out of a project's stock as it is used on site." : "Correct stock after a physical count, loss or damage. This does not change any bill."} submitLabel={usage ? "Record use" : "Adjust stock"} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField control={control} name="projectId" label="Project" options={options.openProjects} className="sm:col-span-2" onSelect={() => usage && !materialId && setValue("materialId", "")} />
        <SelectField control={control} name="materialId" label="Material" options={materials} className="sm:col-span-2" />
        {!usage && <SelectField control={control} name="direction" label="Change" options={[{ value: "remove", label: "Remove from stock" }, { value: "add", label: "Add to stock" }]} />}
        <NumberField control={control} name="quantity" label="Quantity" suffix={unit} />
        <TextField control={control} name="date" label="Date" type="date" max={today()} />
        {project && material && (
          <p className="num rounded-md border bg-muted/50 px-3 py-2 text-[0.8125rem] sm:col-span-2" aria-live="polite">
            In stock now: <strong>{fmt.number(onHand)} {unit}</strong>. After this: <strong className={onHand + change < 0 ? "text-danger" : undefined}>{fmt.number(onHand + change)} {unit}</strong>.
          </p>
        )}
        <TextareaField control={control} name="note" label={usage ? "Used for" : "Reason"} optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
