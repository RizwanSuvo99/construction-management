"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FileField, IMAGE_TYPES, TextField } from "@/components/forms/fields";
import { DetailList, PageHeader, Panel } from "@/components/shared/page";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { files, phone, required } from "@/lib/validation";
import { settingsService } from "@/services";
import { SettingsForm } from "./settings-form";

const schema = z.object({ name: required("Enter your name"), email: z.email("Enter a valid email address"), phone, photo: files });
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
    if (await run(() => settingsService.updateProfile({ ...rest, photo: photo[0] }), "Profile saved")) reset(values);
  });
  return (
    <div className="grid grid-cols-1 gap-4">
      <SettingsForm title="Your details" pending={pending} dirty={formState.isDirty} onSubmit={submit}>
        <TextField control={control} name="name" label="Full name" />
        <TextField control={control} name="email" label="Email" type="email" />
        <TextField control={control} name="phone" label="Phone number" type="tel" />
        <FileField control={control} name="photo" label="Photo" optional accept={IMAGE_TYPES} prompt="Choose or drop a photo" className="sm:col-span-2" />
      </SettingsForm>
      <Panel title="Your access" description="Set by a Super Admin under User management.">
        <DetailList
          columns={2}
          items={[
            { label: "Role", value: role?.name ?? "None", note: role?.description },
            { label: "Projects", value: user.allProjects ? "All projects" : user.projectIds.map((id) => books.projects.get(id)?.name).filter(Boolean).join(", ") || "None" },
          ]}
        />
      </Panel>
    </div>
  );
}

export function ProfilePage() {
  return (
    <>
      <PageHeader title="Your profile" />
      <div className="max-w-3xl">
        <ProfileForm />
      </div>
    </>
  );
}
