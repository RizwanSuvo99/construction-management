import type { Prisma } from "../generated/prisma/client.js";
import type { Principal } from "./principal.js";
import type { ModuleKey } from "./words.js";

/**
 * Some records appear on the screens of several modules: a project page lists its
 * bills, a supplier page its purchases. These lists say which modules show what,
 * so a role receives exactly the records its screens need.
 */
export const READERS = {
  projects: ["projects", "dashboard", "expenses", "finance", "materials", "suppliers", "workforce", "documents", "reports", "users", "settings"],
  /** Budget, land price and capital of a project. */
  projectMoney: ["projects", "dashboard", "finance", "reports"],
  bills: ["expenses", "finance", "projects", "dashboard", "reports"],
  investments: ["finance", "reports"],
  materials: ["materials", "expenses", "reports"],
  stock: ["materials", "reports"],
  suppliers: ["suppliers", "expenses", "finance", "projects", "dashboard", "reports", "materials"],
  stages: ["projects", "dashboard", "finance", "reports"],
  employees: ["workforce", "expenses", "finance", "projects", "dashboard", "reports"],
} satisfies Record<string, readonly ModuleKey[]>;

/** Bills a user may see. Without a money module, only the kind their own module lists. */
export function visibleBills(me: Principal): Prisma.ExpenseWhereInput {
  if (me.canViewAny(READERS.bills)) return me.inProjects;
  const kinds: Prisma.ExpenseWhereInput[] = [];
  if (me.can("suppliers", "view")) kinds.push({ supplierId: { not: null } });
  if (me.can("materials", "view")) kinds.push({ materialId: { not: null } });
  if (me.can("workforce", "view")) kinds.push({ employeeId: { not: null } });
  // An empty OR matches nothing, which is what a role without any of them should get.
  return { ...me.inProjects, OR: kinds };
}
