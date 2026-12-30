"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FileField, IMAGE_TYPES, TextField } from "@/components/forms/fields";
import { DetailList, PageHeader, Panel } from "@/components/shared/page";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { files, newPassword, passwordsDiffer, phone, required } from "@/lib/validation";
import { authService, settingsService } from "@/services";
import { t } from "@/i18n";
import { SettingsForm } from "./settings-form";

const schema = z.object({ name: required(t("Enter your name")), email: z.email(t("Enter a valid email address")), phone, photo: files });
type Values = z.infer<typeof schema>;

export function ProfileForm() {
  const { user } = useApp();
  // Switching user must load the new person's details, so the form is tied to the user id.
  return <ProfileFields key={user.id} />;
}

function ProfileFields() {
  const { user, role, books } = useApp();
  const { pending, run } = useAction();
  const { control, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: user.name, email: user.email, phone: user.phone, photo: user.photo ? [user.photo] : [] } });
  const submit = handleSubmit(async (values) => {
    const { photo, ...rest } = values;
    if (await run(() => settingsService.updateProfile({ ...rest, photo: photo[0] }), t("Profile saved"))) reset(values);
  });
  return (
    <div className="grid grid-cols-1 gap-4">
      <SettingsForm title={t("Your details")} pending={pending} dirty={formState.isDirty} onSubmit={submit}>
        <TextField control={control} name="name" label={t("Full name")} />
        <TextField control={control} name="email" label={t("Email")} type="email" />
        <TextField control={control} name="phone" label={t("Phone number")} type="tel" />
        <FileField control={control} name="photo" label={t("Photo")} optional accept={IMAGE_TYPES} prompt={t("Choose or drop a photo")} className="sm:col-span-2" />
      </SettingsForm>
      <PasswordFields />
      <Panel title={t("Your access")} description={t("Set by a Super Admin under User management.")}>
        <DetailList
          columns={2}
          items={[
            { label: t("Role"), value: role?.name ?? t("None"), note: role?.description },
            { label: t("Projects"), value: user.allProjects ? t("All projects") : user.projectIds.map((id) => books.projects.get(id)?.name).filter(Boolean).join(", ") || t("None") },
          ]}
        />
      </Panel>
    </div>
  );
}

const passwordSchema = z.object({ current: z.string().min(1, t("Enter your current password")), password: newPassword, repeat: z.string() }).refine((value) => value.password === value.repeat, passwordsDiffer);
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordFields() {
  const { user } = useApp();
  const { pending, run } = useAction();
  const { control, handleSubmit, reset, formState } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { current: "", password: "", repeat: "" } });
  const submit = handleSubmit(async ({ current, password }) => {
    if (await run(() => authService.changePassword(current, password), t("Password changed"))) reset();
  });
  return (
    <SettingsForm title={t("Password")} description={t("Changing it signs you out everywhere else.")} pending={pending} dirty={formState.isDirty} onSubmit={submit}>
      <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
      <TextField control={control} name="current" label={t("Current password")} type="password" autoComplete="current-password" className="sm:col-span-2" />
      <TextField control={control} name="password" label={t("New password")} type="password" autoComplete="new-password" hint={t("At least 10 characters.")} />
      <TextField control={control} name="repeat" label={t("Repeat the new password")} type="password" autoComplete="new-password" />
    </SettingsForm>
  );
}

export function ProfilePage() {
  return (
    <>
      <PageHeader title={t("Your profile")} />
      <div className="max-w-3xl">
        <ProfileForm />
      </div>
    </>
  );
}
