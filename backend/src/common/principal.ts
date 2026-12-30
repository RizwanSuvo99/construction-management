import type { ModuleKey, PermissionAction } from "./words.js";
import { ACTION_LABELS, MODULE_LABELS } from "./words.js";
import { forbidden, gone } from "./app-error.js";

/** Who is making the request, with their permissions as they are right now. */
export class Principal {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly role: { id: string; name: string },
    readonly permissions: ReadonlySet<string>,
    readonly allProjects: boolean,
    readonly projectIds: readonly string[],
    readonly sessionId: string,
    /** The Super Admin behind the session while they view the app as someone else. */
    readonly viewer?: { id: string; name: string },
  ) {}

  can(module: ModuleKey, action: PermissionAction) {
    return this.permissions.has(`${module}:${action}`);
  }

  canViewAny(modules: readonly ModuleKey[]) {
    return modules.some((module) => this.can(module, "view"));
  }

  assertCan(module: ModuleKey, action: PermissionAction) {
    if (!this.can(module, action)) throw forbidden("The {0} role does not have “{1}” permission in {2}.", this.role.name, ACTION_LABELS[action], MODULE_LABELS[module]);
  }

  sees(projectId: string | null | undefined) {
    return this.allProjects || (!!projectId && this.projectIds.includes(projectId));
  }

  /** Hides records of other projects as if they did not exist. */
  assertProject(projectId: string | null | undefined, label = "project") {
    if (!this.sees(projectId)) throw gone(label);
  }

  /** Prisma filter for tables with a project. */
  get inProjects(): { projectId?: { in: string[] } } {
    return this.allProjects ? {} : { projectId: { in: [...this.projectIds] } };
  }
}
