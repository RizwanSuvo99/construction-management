"use client";

import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { PersonAvatar } from "@/components/shared/avatar";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { userService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { User } from "@/types";
import { PermissionGrid } from "./user-forms";

const ActiveBadge = ({ user }: { user: User }) => <Status tone={user.active ? "positive" : "neutral"}>{user.active ? "Active" : "Inactive"}</Status>;

export function UsersPage() {
  const { db, books, can, fmt, user: me } = useApp();
  const { values, set, reset, active, changed } = useFilters({ search: "", role: "", status: "" });
  const roleOf = (user: User) => db.roles.find((role) => role.id === user.roleId)?.name ?? "No role";
  const accessOf = (user: User) => (user.allProjects ? "All projects" : user.projectIds.map((id) => books.projects.get(id)?.name).filter(Boolean).join(", ") || "None");
  const rows = db.users.filter((user) => matches(values.search, user.name, user.email, user.phone) && (!values.role || user.roleId === values.role) && (!values.status || String(user.active) === values.status));

  const actions = (user: User) => (
    <RowActions
      label={user.name}
      actions={[
        { label: "Edit access", icon: Pencil, onSelect: () => openModal("user", { user }), hidden: !can("users", "edit") },
        {
          label: "Delete",
          icon: Trash2,
          destructive: true,
          hidden: !can("users", "delete") || user.id === me.id,
          onSelect: () => confirm({ title: `Delete ${user.name}?`, description: "They lose access. Their past entries stay in the activity log.", confirmLabel: "Delete user", success: "User deleted", action: () => userService.remove(user.id) }),
        },
      ]}
    />
  );
  const columns: Column<User>[] = [
    { id: "name", header: "User", value: (user) => user.name, cell: (user) => (<span className="flex items-center gap-2.5"><PersonAvatar name={user.name} photo={user.photo} /><span><span className="font-medium">{user.name}</span>{user.id === me.id && <span className="text-muted-foreground"> (you)</span>}<span className="block text-xs text-muted-foreground">{user.email}</span></span></span>) },
    { id: "role", header: "Role", value: roleOf },
    { id: "phone", header: "Phone", value: (user) => user.phone, cell: (user) => <span className="num whitespace-nowrap">{user.phone}</span> },
    { id: "access", header: "Project access", value: accessOf, cell: (user) => <span className="block max-w-80">{accessOf(user)}</span> },
    { id: "last", header: "Last active", value: (user) => user.lastActiveAt ?? "", cell: (user) => <span className="num whitespace-nowrap">{user.lastActiveAt ? fmt.dateTime(user.lastActiveAt) : "Never"}</span> },
    { id: "status", header: "Status", value: (user) => (user.active ? "Active" : "Inactive"), cell: (user) => <ActiveBadge user={user} /> },
    { id: "actions", header: "", cell: actions },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description="Who can use the app, in which role, and for which projects. To see what someone sees, choose them in the account menu."
        actions={
          can("users", "create") && (
            <Button onClick={() => openModal("user", {})}>
              <UserPlus /> Create user
            </Button>
          )
        }
      />
      <Panel flush>
        <div className="border-b p-3">
          <FilterBar search={values.search} onSearch={(value) => set("search", value)} searchPlaceholder="Search users" active={active} changed={changed} onReset={reset}>
            <FilterSelect label="Role" value={values.role} onChange={(value) => set("role", value)} options={db.roles.map((role) => ({ value: role.id, label: role.name }))} />
            <FilterSelect label="Status" value={values.status} onChange={(value) => set("status", value)} options={[{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }]} />
          </FilterBar>
        </div>
        <DataTable
          rows={rows}
          columns={columns}
          rowId={(user) => user.id}
          initialSort={{ id: "name", desc: false }}
          empty={{ title: "No users match these filters" }}
          mobile={(user) => (
            <div className="flex items-start gap-3">
              <PersonAvatar name={user.name} photo={user.photo} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{user.name}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{roleOf(user)}</p>
                <p className="text-xs text-muted-foreground">{accessOf(user)}</p>
                <div className="mt-1.5">
                  <ActiveBadge user={user} />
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
        title="Roles & permissions"
        description="A role decides which modules a user can open and what they can do there."
        actions={
          can("users", "create") && (
            <Button onClick={() => openModal("role", {})}>
              <Plus /> Create role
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
                  <Button variant="ghost" onClick={() => confirm({ title: `Delete ${role.name}?`, description: "Only a role without users can be deleted.", confirmLabel: "Delete role", success: "Role deleted", action: () => userService.removeRole(role.id) })}>
                    <Trash2 /> Delete
                  </Button>
                )}
                {!locked && can("users", "edit") && (
                  <Button variant="outline" onClick={() => openModal("role", { role })}>
                    <Pencil /> Edit permissions
                  </Button>
                )}
              </div>
            }
          >
            <PermissionGrid value={role.permissions} disabled />
            {locked && <p className="mt-2 text-[0.8125rem] text-muted-foreground">Super Admin always keeps full access, so the company cannot lock itself out.</p>}
          </Panel>
        )}
      </div>
    </>
  );
}
