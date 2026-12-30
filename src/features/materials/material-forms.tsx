"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { asOptions, NumberField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { MATERIAL_CATEGORIES } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { unitName } from "@/lib/format";
import { useOptions } from "@/hooks/use-options";
import { today } from "@/lib/dates";
import { isoDate, quantity as quantityRule, required, stockLevel } from "@/lib/validation";
import { materialService, stockOnHand } from "@/services";
import { t } from "@/i18n";
import { closeModal, type ModalProps } from "@/store/modal-store";

const materialSchema = z.object({
  name: required(t("Enter a material name")),
  category: required(t("Choose a material group")),
  unit: required(t("Choose a unit")),
  expenseCategoryId: required(t("Choose an expense category")),
  reorderLevel: stockLevel,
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
    if (await run(() => materialService.save(values, material?.id), material ? t("Material saved") : t("Material added"))) closeModal();
  });
  return (
    <FormSheet title={material ? t("Edit {0}", material.name) : t("Add material")} submitLabel={material ? t("Save material") : t("Add material")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField control={control} name="name" label={t("Material name")} className="sm:col-span-2" />
        <SelectField control={control} name="category" label={t("Category")} options={asOptions([...new Set([...MATERIAL_CATEGORIES, ...db.materials.map((item) => item.category)])])} />
        <SelectField control={control} name="unit" label={t("Unit")} options={asOptions(settings.units)} disabled={hasStock} hint={hasStock ? t("Fixed, because stock is already recorded in this unit.") : undefined} />
        <SelectField control={control} name="expenseCategoryId" label={t("Expense category")} options={options.categories} hint={t("Where purchase bills are booked.")} />
        <NumberField control={control} name="reorderLevel" label={t("Low stock level")} hint={t("Checked separately for each project.")} />
        <TextareaField control={control} name="notes" label={t("Notes")} optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}

const stockSchema = z.object({
  projectId: required(t("Choose a project")),
  materialId: required(t("Choose a material")),
  direction: z.enum(["add", "remove"]),
  quantity: quantityRule(t("Enter a quantity above 0")),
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
  const unit = unitName(material?.unit);
  const onHand = project && chosen ? stockOnHand(chosen, project) : 0;
  const change = (quantity || 0) * (usage || direction === "remove" ? -1 : 1);
  // Only what the project actually holds can be used up.
  const held = new Set(db.inventory.filter((row) => row.projectId === project).map((row) => row.materialId));
  const materials = usage && project ? options.materials.filter((option) => held.has(option.value)) : options.materials;

  const submit = handleSubmit(async ({ direction: way, ...values }) => {
    const signed = usage ? values.quantity : way === "add" ? values.quantity : -values.quantity;
    const note = values.note.trim() || (usage ? "Issued to site" : "Stock count correction");
    if (await run(() => materialService.move({ ...values, note, quantity: signed, type }), usage ? t("Material use recorded") : t("Stock adjusted"))) closeModal();
  });

  return (
    <FormSheet title={usage ? t("Record material use") : t("Adjust stock")} description={usage ? t("Take material out of a project's stock as it is used on site.") : t("Correct stock after a physical count, loss or damage. This does not change any bill.")} submitLabel={usage ? t("Record use") : t("Adjust stock")} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField control={control} name="projectId" label={t("Project")} options={options.openProjects} className="sm:col-span-2" onSelect={() => usage && !materialId && setValue("materialId", "")} />
        <SelectField control={control} name="materialId" label={t("Material")} options={materials} className="sm:col-span-2" />
        {!usage && <SelectField control={control} name="direction" label={t("Change")} options={[{ value: "remove", label: t("Remove from stock") }, { value: "add", label: t("Add to stock") }]} />}
        <NumberField control={control} name="quantity" label={t("Quantity")} suffix={unit} />
        <TextField control={control} name="date" label={t("Date")} type="date" max={today()} />
        {project && material && (
          <p className="num rounded-md border bg-muted/50 px-3 py-2 text-[0.8125rem] sm:col-span-2" aria-live="polite">
            {t("In stock now")}: <strong>{fmt.number(onHand)} {unit}</strong>. {t("After this")}: <strong className={onHand + change < 0 ? "text-danger" : undefined}>{fmt.number(onHand + change)} {unit}</strong>
          </p>
        )}
        <TextareaField control={control} name="note" label={usage ? t("Used for") : t("Reason")} optional rows={2} className="sm:col-span-2" />
      </div>
    </FormSheet>
  );
}
