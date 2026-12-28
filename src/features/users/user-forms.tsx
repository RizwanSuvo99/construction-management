"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { SelectField, SwitchField, TextareaField, TextField } from "@/components/forms/fields";
import { FormSheet } from "@/components/forms/form-sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { PERMISSION_ACTIONS } from "@/config/constants";
import { MODULE_LABELS } from "@/config/navigation";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { shortLocation } from "@/lib/format";
import { phone, required } from "@/lib/validation";
import { userService } from "@/services";
import { closeModal, type ModalProps } from "@/store/modal-store";
import type { ModuleKey, Permission, PermissionAction } from "@/types";

const userSchema = z
  .object({
    name: required("Enter a name"),
    email: z.email("Enter a valid email address"),
    phone,
    roleId: required("Choose a role"),
    active: z.boolean(),
    allProjects: z.boolean(),
    projectIds: z.array(z.string()),
  })
  .refine((value) => value.allProjects || value.projectIds.length > 0, { path: ["projectIds"], message: "Choose at least one project, or allow all projects" });
type UserValues = z.infer<typeof userSchema>;

export function UserForm({ user }: ModalProps["user"]) {
  const { db } = useApp();
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<UserValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      phone: user?.phone ?? "",
      roleId: user?.roleId ?? "",
      active: user?.active ?? true,
      allProjects: user?.allProjects ?? false,
      projectIds: user?.projectIds ?? [],
    },
  });
  const allProjects = useWatch({ control, name: "allProjects" });
  const submit = handleSubmit(async (values) => {
    const input = { ...values, projectIds: values.allProjects ? [] : values.projectIds, photo: user?.photo };
    if (await run(() => userService.save(input, user?.id), user ? "User saved" : "User created")) closeModal();
  });
  return (
    <FormSheet title={user ? `Edit ${user.name}` : "Create user"} description="Sign-in is added with the backend. For now, a user can be viewed from the account menu." submitLabel={user ? "Save user" : "Create user"} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField control={control} name="name" label="Full name" />
        <TextField control={control} name="email" label="Email" type="email" />
        <TextField control={control} name="phone" label="Phone number" type="tel" placeholder="01711-000000" />
        <SelectField control={control} name="roleId" label="Role" options={db.roles.map((role) => ({ value: role.id, label: role.name, hint: role.description }))} />
        <SwitchField control={control} name="active" label="Active" hint="Inactive users cannot use the app." className="rounded-md border p-3 sm:col-span-2" />
        <SwitchField control={control} name="allProjects" label="Access to all projects" hint="Includes projects created later." className="rounded-md border p-3 sm:col-span-2" />
        {!allProjects && (
          <Controller
            control={control}
            name="projectIds"
            render={({ field, fieldState }) => (
              <fieldset className="sm:col-span-2">
                <legend className="text-[0.8125rem] font-medium">Project access</legend>
                <ul className="mt-1.5 divide-y rounded-md border">
                  {db.projects.map((project) => (
                    <li key={project.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
                        <Checkbox checked={field.value.includes(project.id)} onCheckedChange={(checked) => field.onChange(checked ? [...field.value, project.id] : field.value.filter((id) => id !== project.id))} />
                        <span className="min-w-0">
                          <span className="block truncate">{project.name}</span>
                          <span className="block text-xs text-muted-foreground">{shortLocation(project.location)}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                {fieldState.error && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {fieldState.error.message}
                  </p>
                )}
              </fieldset>
            )}
          />
        )}
      </div>
    </FormSheet>
  );
}

const MODULES = Object.keys(MODULE_LABELS) as ModuleKey[];

/** Other actions make no sense without being able to see the module. */
export function togglePermission(permissions: Permission[], module: ModuleKey, action: PermissionAction, on: boolean): Permission[] {
  const current = permissions.find((entry) => entry.module === module)?.actions ?? [];
  let actions: PermissionAction[];
  if (action === "view" && !on) actions = [];
  else if (on) actions = [...new Set<PermissionAction>(["view", ...current, action])];
  else actions = current.filter((item) => item !== action);
  const rest = permissions.filter((entry) => entry.module !== module);
  return actions.length ? [...rest, { module, actions }] : rest;
}

export function PermissionGrid({ value, onChange, disabled }: { value: Permission[]; onChange?: (value: Permission[]) => void; disabled?: boolean }) {
  const has = (module: ModuleKey, action: PermissionAction) => value.some((entry) => entry.module === module && entry.actions.includes(action));
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-[0.8125rem]">
        <thead>
          <tr className="border-b bg-muted/60 text-xs text-muted-foreground">
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Module
            </th>
            {PERMISSION_ACTIONS.map((action) => (
              <th key={action} scope="col" className="px-2 py-2 font-medium capitalize">
                {action}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {MODULES.map((module) => (
            <tr key={module}>
              <th scope="row" className="px-3 py-2 text-left font-normal whitespace-nowrap">
                {MODULE_LABELS[module]}
              </th>
              {PERMISSION_ACTIONS.map((action) => (
                <td key={action} className="px-2 py-2 text-center">
                  <Checkbox className="mx-auto" aria-label={`${action} ${MODULE_LABELS[module]}`} disabled={disabled} checked={has(module, action)} onCheckedChange={(checked) => onChange?.(togglePermission(value, module, action, checked === true))} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const roleSchema = z.object({
  name: required("Enter a role name"),
  description: z.string(),
  permissions: z.custom<Permission[]>((value) => Array.isArray(value) && value.length > 0, "Allow at least one module"),
});
type RoleValues = z.infer<typeof roleSchema>;

export function RoleForm({ role }: ModalProps["role"]) {
  const { pending, run } = useAction();
  const { control, handleSubmit } = useForm<RoleValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: role?.name ?? "", description: role?.description ?? "", permissions: role?.permissions ?? [{ module: "dashboard", actions: ["view"] }] },
  });
  const submit = handleSubmit(async (values) => {
    if (await run(() => userService.saveRole(values, role?.id), role ? "Role saved" : "Role created")) closeModal();
  });
  return (
    <FormSheet wide title={role ? `Edit ${role.name}` : "Create role"} submitLabel={role ? "Save role" : "Create role"} pending={pending} onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4">
        <TextField control={control} name="name" label="Role name" />
        <TextareaField control={control} name="description" label="Description" optional rows={2} />
        <Controller
          control={control}
          name="permissions"
          render={({ field, fieldState }) => (
            <div className="grid gap-1.5">
              <p className="text-[0.8125rem] font-medium">Permissions</p>
              <PermissionGrid value={field.value} onChange={field.onChange} />
              {fieldState.error && (
                <p role="alert" className="text-xs text-danger">
                  {fieldState.error.message}
                </p>
              )}
            </div>
          )}
        />
      </div>
    </FormSheet>
  );
}
