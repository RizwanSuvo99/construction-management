"use client";

import { KeyRound, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { PersonAvatar } from "@/components/shared/avatar";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { type PasswordLink, userService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { User } from "@/types";
import { t } from "@/i18n";
import { PermissionGrid } from "./user-forms";

const ActiveBadge = ({ user }: { user: User }) => <Status tone={user.active ? "positive" : "neutral"}>{user.active ? t("Active") : t("Inactive")}</Status>;

const AccountState = ({ user }: { user: User }) => (
  <>
    <ActiveBadge user={user} />
    {user.active && !user.hasPassword && <span className="mt-1 block text-xs text-muted-foreground">{t("No password chosen yet")}</span>}
  </>
);

export function UsersPage() {
  const { db, books, can, fmt, user: me } = useApp();
  const { run } = useAction();
  const { values, set, reset, active, changed } = useFilters({ search: "", role: "", status: "" });
  const roleOf = (user: User) => db.roles.find((role) => role.id === user.roleId)?.name ?? t("No role");
  const accessOf = (user: User) => (user.allProjects ? t("All projects") : user.projectIds.map((id) => books.projects.get(id)?.name).filter(Boolean).join(", ") || t("None"));
  const rows = db.users.filter((user) => matches(values.search, user.name, user.email, user.phone) && (!values.role || user.roleId === values.role) && (!values.status || String(user.active) === values.status));

  const sendLink = async (user: User) => {
    let link: PasswordLink | undefined;
    await run(async () => {
      link = await userService.createPasswordLink(user.id);
    });
    if (link) openModal("password-link", { name: user.name, link });
  };
  const actions = (user: User) => (
    <RowActions
      label={user.name}
      actions={[
        { label: t("Edit access"), icon: Pencil, onSelect: () => openModal("user", { user }), hidden: !can("users", "edit") },
        { label: t("New password link"), icon: KeyRound, onSelect: () => void sendLink(user), hidden: !can("users", "edit") || !user.active || user.id === me.id },
        {
          label: t("Delete"),
          icon: Trash2,
          destructive: true,
          hidden: !can("users", "delete") || user.id === me.id,
          onSelect: () => confirm({ title: t("Delete {0}?", user.name), description: t("They lose access. Their past entries stay in the activity log."), confirmLabel: t("Delete user"), success: t("User deleted"), action: () => userService.remove(user.id) }),
        },
      ]}
    />
  );
  const columns: Column<User>[] = [
    { id: "name", header: t("User"), value: (user) => user.name, cell: (user) => (<span className="flex items-center gap-2.5"><PersonAvatar name={user.name} photo={user.photo} /><span><span className="font-medium">{user.name}</span>{user.id === me.id && <span className="text-muted-foreground">{" "}{t("(you)")}</span>}<span className="block text-xs text-muted-foreground">{user.email}</span></span></span>) },
    { id: "role", header: t("Role"), value: roleOf },
    { id: "phone", header: t("Phone"), value: (user) => user.phone, cell: (user) => <span className="num whitespace-nowrap">{user.phone}</span> },
    { id: "access", header: t("Project access"), value: accessOf, cell: (user) => <span className="block max-w-80">{accessOf(user)}</span> },
    { id: "last", header: t("Last active"), value: (user) => user.lastActiveAt ?? "", cell: (user) => <span className="num whitespace-nowrap">{user.lastActiveAt ? fmt.dateTime(user.lastActiveAt) : t("Never")}</span> },
    { id: "status", header: t("Status"), value: (user) => (user.active ? t("Active") : t("Inactive")), cell: (user) => <AccountState user={user} /> },
    { id: "actions", header: "", cell: actions },
  ];

  return (
    <>
      <PageHeader
        title={t("Users")}
        description={t("Who can use the app, in which role, and for which projects.")}
        actions={
          can("users", "create") && (
            <Button onClick={() => openModal("user", {})}>
              <UserPlus />{" "}{t("Create user")}
            </Button>
          )
        }
      />
      <Panel flush>
        <div className="border-b p-3">
          <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder={t("Search users")} active={active} changed={changed} onReset={reset}>
            <FilterSelect label={t("Role")} value={values.role} onChange={(value) => set("role", value)} options={db.roles.map((role) => ({ value: role.id, label: role.name }))} />
            <FilterSelect label={t("Status")} value={values.status} onChange={(value) => set("status", value)} options={[{ value: "true", label: t("Active") }, { value: "false", label: t("Inactive") }]} />
          </FilterBar>
        </div>
        <DataTable
          rows={rows}
          columns={columns}
          rowId={(user) => user.id}
          initialSort={{ id: "name", desc: false }}
          empty={{ title: t("No users match these filters") }}
          mobile={(user) => (
            <div className="flex items-start gap-3">
              <PersonAvatar name={user.name} photo={user.photo} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{user.name}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{roleOf(user)}</p>
                <p className="text-xs text-muted-foreground">{accessOf(user)}</p>
                <div className="mt-1.5">
                  <AccountState user={user} />
                </div>
              </div>
              {actions(user)}
            </div>
          )}
        />
      </Panel>
    </>
  );
}

export function RolesPage() {
  const { db, can } = useApp();
  const [chosen, setChosen] = useState(db.roles[0]?.id);
  const role = db.roles.find((item) => item.id === chosen) ?? db.roles[0];
  const locked = role?.id === "role-super-admin";
  return (
    <>
      <PageHeader
        title={t("Roles & permissions")}
        description={t("A role decides which modules a user can open and what they can do there.")}
        actions={
          can("users", "create") && (
            <Button onClick={() => openModal("role", {})}>
              <Plus />{" "}{t("Create role")}
            </Button>
          )
        }
      />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <ul className="divide-y overflow-hidden rounded-md border bg-card">
          {db.roles.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={item.id === role?.id} onClick={() => setChosen(item.id)} className={cn("w-full px-4 py-3 text-left outline-none hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", item.id === role?.id && "bg-accent shadow-[inset_2px_0_0_var(--primary)]")}>
                <span className="block font-medium">{item.name}</span>
                <span className="block text-xs text-muted-foreground">{plural(db.users.filter((user) => user.roleId === item.id).length, "user")}</span>
              </button>
            </li>
          ))}
        </ul>
        {role && (
          <Panel
            title={role.name}
            description={role.description}
            action={
              <div className="flex gap-2">
                {!role.system && can("users", "delete") && (
                  <Button variant="ghost" onClick={() => confirm({ title: t("Delete {0}?", role.name), description: t("Only a role without users can be deleted."), confirmLabel: t("Delete role"), success: t("Role deleted"), action: () => userService.removeRole(role.id) })}>
                    <Trash2 />{" "}{t("Delete")}
                  </Button>
                )}
                {!locked && can("users", "edit") && (
                  <Button variant="outline" onClick={() => openModal("role", { role })}>
                    <Pencil />{" "}{t("Edit permissions")}
                  </Button>
                )}
              </div>
            }
          >
            <PermissionGrid value={role.permissions} disabled />
            {locked && <p className="mt-2 text-[0.8125rem] text-muted-foreground">{t("Super Admin always keeps full access, so the company cannot lock itself out.")}</p>}
          </Panel>
        )}
      </div>
    </>
  );
}
