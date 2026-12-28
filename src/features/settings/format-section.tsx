"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { asOptions, SelectField, TextField } from "@/components/forms/fields";
import { Panel } from "@/components/shared/page";
import { LAND_UNITS } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { today } from "@/lib/dates";
import { createFormatters } from "@/lib/format";
import { required } from "@/lib/validation";
import { settingsService } from "@/services";
import type { DateFormat, LandUnit, NumberGrouping } from "@/types";
import { ListEditor } from "./list-editor";
import { SettingsForm } from "./settings-form";

const DATE_FORMATS: DateFormat[] = ["d MMM yyyy", "dd/MM/yyyy", "yyyy-MM-dd", "MMM d, yyyy"];
const schema = z.object({
  code: required("Enter a currency code"),
  symbol: required("Enter a symbol"),
  grouping: z.custom<NumberGrouping>(),
  decimals: z.enum(["0", "2"]),
  dateFormat: z.custom<DateFormat>(),
  landUnit: z.custom<LandUnit>(),
});
type Values = z.infer<typeof schema>;

export function FormatSection() {
  const { db, settings, can } = useApp();
  const { pending, run } = useAction();
  const locked = !can("settings", "edit");
  const { control, handleSubmit, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { code: settings.currency.code, symbol: settings.currency.symbol, grouping: settings.currency.grouping, decimals: settings.currency.decimals === 2 ? "2" : "0", dateFormat: settings.dateFormat, landUnit: settings.landUnit },
  });
  const toSettings = (values: Values) => ({
    currency: { code: values.code, symbol: values.symbol, grouping: values.grouping, decimals: values.decimals === "2" ? (2 as const) : (0 as const) },
    dateFormat: values.dateFormat,
    landUnit: values.landUnit,
  });
  const values = useWatch({ control }) as Values;
  const sample = createFormatters({ ...settings, ...toSettings(values) });
  const usedUnits = new Set([...db.expenses.map((item) => item.unit), ...db.materials.map((item) => item.unit)]);
  const submit = handleSubmit(async (next) => {
    if (await run(() => settingsService.update(toSettings(next), "Currency and formats"), "Formats saved")) reset(next);
  });
  return (
    <div className="grid grid-cols-1 gap-4">
      <SettingsForm title="Currency, dates and land" description="Changes how figures are shown. Amounts already recorded are not converted." pending={pending} dirty={formState.isDirty} locked={locked} onSubmit={submit}>
        <TextField control={control} name="code" label="Currency code" />
        <TextField control={control} name="symbol" label="Currency symbol" />
        <SelectField control={control} name="grouping" label="Number grouping" options={[{ value: "lakh", label: "Lakh and crore, 12,34,56,789" }, { value: "international", label: "Thousands and millions, 123,456,789" }]} />
        <SelectField control={control} name="decimals" label="Decimals" options={[{ value: "0", label: "None" }, { value: "2", label: "Two" }]} />
        <SelectField control={control} name="dateFormat" label="Date format" options={DATE_FORMATS.map((value) => ({ value, label: createFormatters({ ...settings, dateFormat: value }).date(today()) }))} />
        <SelectField control={control} name="landUnit" label="Default land unit" options={asOptions(LAND_UNITS)} />
        <p className="num rounded-md border bg-muted/50 px-3 py-2 text-[0.8125rem] sm:col-span-2">
          Preview: {sample.money(123456789)}, shortened to {sample.compact(123456789)}, on {sample.date(today())}
        </p>
      </SettingsForm>
      <Panel title="Measurement units" description="Offered when recording expenses and materials.">
        <ListEditor
          values={settings.units}
          itemName="unit"
          locked={locked}
          blocked={(value) => (usedUnits.has(value) ? "in use" : undefined)}
          onChange={(units) => run(() => settingsService.update({ units }, "Measurement units"), "Units updated")}
        />
      </Panel>
    </div>
  );
}
