import type { ModuleKey, PermissionAction, Role } from "@/types";

/** Hides what a role cannot do. The server checks every request again. */
export const roleCan = (role: Role | undefined, module: ModuleKey, action: PermissionAction) =>
  role?.permissions.some((entry) => entry.module === module && entry.actions.includes(action)) ?? false;
