"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FileField, IMAGE_TYPES, TextField } from "@/components/forms/fields";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { files, optionalEmail, required } from "@/lib/validation";
import { settingsService } from "@/services";
import { t } from "@/i18n";
import { SettingsForm } from "./settings-form";

const schema = z.object({ name: required(t("Enter the company name")), tagline: z.string(), phone: z.string(), email: optionalEmail, address: z.string(), registration: z.string(), logo: files });
type Values = z.infer<typeof schema>;

export function CompanySection() {
  const { settings, can } = useApp();
  const { pending, run } = useAction();
  const { logo: savedLogo, ...company } = settings.company;
  const { control, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { ...company, logo: savedLogo ? [savedLogo] : [] } });
  const submit = handleSubmit(async (values) => {
    const { logo, ...rest } = values;
    if (await run(() => settingsService.update({ company: { ...rest, logo: logo[0] } }, "Company profile"), t("Company profile saved"))) reset(values);
  });
  return (
    <SettingsForm title={t("Company profile")} description={t("The name and logo appear in the sidebar and on vouchers.")} pending={pending} dirty={formState.isDirty} locked={!can("settings", "edit")} onSubmit={submit}>
      <TextField control={control} name="name" label={t("Company name")} />
      <TextField control={control} name="tagline" label={t("Line under the name")} optional />
      <TextField control={control} name="phone" label={t("Phone")} type="tel" optional />
      <TextField control={control} name="email" label={t("Email")} type="email" optional />
      <TextField control={control} name="registration" label={t("Registration number")} optional />
      <TextField control={control} name="address" label={t("Address")} optional className="sm:col-span-2" />
      <FileField control={control} name="logo" label={t("Company logo")} optional accept={IMAGE_TYPES} prompt={t("Choose or drop a square image")} className="sm:col-span-2" />
    </SettingsForm>
  );
}
