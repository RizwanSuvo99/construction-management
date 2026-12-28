import type { Database, ModuleKey, PermissionAction, Role, User } from "@/types";

export const roleCan = (role: Role | undefined, module: ModuleKey, action: PermissionAction) =>
  role?.permissions.some((entry) => entry.module === module && entry.actions.includes(action)) ?? false;

/** Limits the database to the projects a user may see. */
export function scopeDatabase(db: Database, user: User | undefined): Database {
  if (!user || user.allProjects) return db;
  const allowed = new Set(user.projectIds);
  const visible = <T extends { projectId: string }>(items: T[]) => items.filter((item) => allowed.has(item.projectId));
  const expenses = visible(db.expenses);
  const expenseIds = new Set(expenses.map((expense) => expense.id));
  return {
    ...db,
    projects: db.projects.filter((project) => allowed.has(project.id)),
    expenses,
    payments: db.payments.filter((payment) => expenseIds.has(payment.expenseId)),
    investments: visible(db.investments),
    inventory: visible(db.inventory),
    attendance: visible(db.attendance),
    documents: visible(db.documents),
    stages: visible(db.stages),
    progress: visible(db.progress),
    employees: db.employees.filter((person) => !person.projectId || allowed.has(person.projectId)),
    activity: db.activity.filter((entry) => !entry.projectId || allowed.has(entry.projectId)),
  };
}
