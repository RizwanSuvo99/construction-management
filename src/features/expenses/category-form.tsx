"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { SelectField, SwitchField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/components/shared/category-icon";
import { useAction } from "@/hooks/use-action";
import { useOptions } from "@/hooks/use-options";
import { cn } from "@/lib/utils";
import { orUndefined, required } from "@/lib/validation";
import { categoryService } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";
import { useApp } from "@/hooks/use-app";

const schema = z.object({
  name: required("Enter a category name"),
  description: z.string(),
  parentId: z.string(),
  icon: z.string(),
  color: z.string(),
  active: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function CategoryForm({ category, parentId }: ModalProps["category"]) {
  const { rootCategories } = useOptions();
  const { books } = useApp();
  const { pending, run } = useAction();
  const parent = parentId ? books.categories.get(parentId) : undefined;
  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      description: category?.description ?? "",
      parentId: category?.parentId ?? parentId ?? "",
      icon: category?.icon ?? parent?.icon ?? "other",
      color: category?.color ?? parent?.color ?? CATEGORY_COLORS[0],
      active: category?.active ?? true,
    },
  });
  const color = useWatch({ control, name: "color" });

  const submit = handleSubmit(async (values) => {
    const input = { ...values, parentId: orUndefined(values.parentId) };
    if (await run(() => categoryService.save(input, category?.id), category ? "Category saved" : "Category created")) closeModal();
  });

  return (
    <FormSheet title={category ? `Edit ${category.name}` : parent ? `New subcategory of ${parent.name}` : "New category"} submitLabel={category ? "Save category" : "Create category"} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4">
        <TextField control={control} name="name" label="Name" />
        <TextareaField control={control} name="description" label="Description" optional rows={2} />
        <SelectField control={control} name="parentId" label="Parent category" optional clearable placeholder="None, this is a main category" options={rootCategories.filter((option) => option.value !== category?.id)} />
        <Controller
          control={control}
          name="icon"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-1.5 text-[0.8125rem] font-medium">Icon</legend>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
                  <button key={key} type="button" aria-label={`${key} icon`} aria-pressed={field.value === key} onClick={() => field.onChange(key)} className={cn("flex size-9 items-center justify-center rounded-md border bg-card text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/40", field.value === key && "border-primary ring-1 ring-primary")} style={field.value === key ? { color } : undefined}>
                    <Icon className="size-4.5" />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        />
        <Controller
          control={control}
          name="color"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-1.5 text-[0.8125rem] font-medium">Color</legend>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_COLORS.map((value, index) => (
                  <button key={value} type="button" aria-label={`Color ${index + 1}`} aria-pressed={field.value === value} onClick={() => field.onChange(value)} className={cn("size-7 rounded-md outline-offset-2 outline-transparent focus-visible:outline-2 focus-visible:outline-ring", field.value === value && "outline-2 outline-foreground")} style={{ backgroundColor: value }} />
                ))}
              </div>
            </fieldset>
          )}
        />
        <SwitchField control={control} name="active" label="Available for new expenses" hint="Turning this off keeps past bills but hides the category from forms." className="rounded-md border p-3" />
      </div>
    </FormSheet>
  );
}
