import { MODULE_LABELS } from "@/config/navigation";
import { roleCan } from "@/lib/access";
import { getDb } from "@/store/database-store";
import type { ActivityAction, ActivityLog, ModuleKey, PermissionAction } from "@/types";
import { type Operation, ServiceError } from "./data-source";
import { randomId } from "@/lib/random-id";

export const newId = (prefix: string) => `${prefix}-${randomId()}`;

/** Next human-readable number in a series, e.g. EXP-0101. */
export function nextNumber(prefix: string, existing: string[]): string {
  const highest = existing.reduce((max, value) => Math.max(max, Number(value.split("-").pop()) || 0), 0);
  return `${prefix}-${String(highest + 1).padStart(4, "0")}`;
}

/** Mirrors the check a backend would make on every write. */
export function assertCan(module: ModuleKey, action: PermissionAction) {
  const { users, roles, settings } = getDb();
  const user = users.find((item) => item.id === settings.currentUserId);
  const role = roles.find((item) => item.id === user?.roleId);
  if (!roleCan(role, module, action)) {
    throw new ServiceError(`The ${role?.name ?? "current"} role cannot ${action} records in ${MODULE_LABELS[module]}.`);
  }
}

export function logEntry(entry: {
  action: ActivityAction;
  module: ModuleKey;
  record: string;
  description: string;
  projectId?: string;
}): Operation {
  const record: ActivityLog = {
    ...entry,
    id: newId("act"),
    userId: getDb().settings.currentUserId,
    at: new Date().toISOString(),
  };
  return { type: "put", collection: "activity", record };
}

export function findOrFail<T extends { id: string }>(items: T[], id: string, label: string): T {
  const item = items.find((row) => row.id === id);
  if (!item) throw new ServiceError(`This ${label} no longer exists.`);
  return item;
}
