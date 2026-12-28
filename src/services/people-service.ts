import { WAGE_CATEGORY_ID } from "@/config/constants";
import { commit, getDb } from "@/store/database-store";
import type { AttendanceStatus, Employee, PaymentMethod, Role, User } from "@/types";
import { type Operation, ServiceError } from "./data-source";
import { expenseService } from "./expense-service";
import { assertCan, findOrFail, logEntry, newId, nextNumber } from "./shared";

export type EmployeeInput = Omit<Employee, "id" | "code">;
export type UserInput = Omit<User, "id" | "lastActiveAt">;
export type RoleInput = Omit<Role, "id" | "system">;

export interface WageInput {
  employeeId: string;
  projectId: string;
  /** Days for daily workers, months for salaried staff. */
  units: number;
  rate: number;
  paidAmount: number;
  method: PaymentMethod;
  date: string;
  notes: string;
}

export const employeeService = {
  async save(input: EmployeeInput, id?: string): Promise<void> {
    assertCan("workforce", id ? "edit" : "create");
    const { employees } = getDb();
    const existing = id ? findOrFail(employees, id, "employee") : undefined;
    const record: Employee = {
      ...input,
      id: existing?.id ?? newId("emp"),
      code: existing?.code ?? nextNumber("NL", employees.map((row) => row.code)),
    };
    await commit([
      { type: "put", collection: "employees", record },
      logEntry({ action: existing ? "updated" : "created", module: "workforce", record: record.name, projectId: record.projectId, description: existing ? "Edited employee details" : `Added an employee as ${record.designation}` }),
    ]);
  },

  async remove(id: string): Promise<void> {
    assertCan("workforce", "delete");
    const { employees, expenses, attendance, projects } = getDb();
    const record = findOrFail(employees, id, "employee");
    if (expenses.some((row) => row.employeeId === id)) {
      throw new ServiceError(`${record.name} has wage records. Set the status to inactive instead.`);
    }
    await commit([
      { type: "delete", collection: "employees", id },
      ...attendance.filter((row) => row.employeeId === id).map((row): Operation => ({ type: "delete", collection: "attendance", id: row.id })),
      ...projects.filter((row) => row.managerId === id).map((row): Operation => ({ type: "put", collection: "projects", record: { ...row, managerId: undefined } })),
      logEntry({ action: "deleted", module: "workforce", record: record.name, description: "Deleted an employee" }),
    ]);
  },

  async markAttendance(entries: { employeeId: string; projectId: string; status: AttendanceStatus }[], date: string): Promise<void> {
    assertCan("workforce", "create");
    await commit([
      ...entries.map((entry): Operation => ({ type: "put", collection: "attendance", record: { ...entry, date, id: `att-${date}-${entry.employeeId}` } })),
      logEntry({ action: "recorded", module: "workforce", record: "Attendance", projectId: entries.length === 1 ? entries[0].projectId : undefined, description: `Marked attendance for ${entries.length} ${entries.length === 1 ? "person" : "people"}` }),
    ]);
  },

  /** Wages are ordinary bills under Labor, so they reach every total exactly once. */
  async recordWage(input: WageInput): Promise<void> {
    assertCan("workforce", "create");
    const { employees, categories } = getDb();
    const person = findOrFail(employees, input.employeeId, "employee");
    const monthly = person.wageType === "monthly";
    const category = categories.find((row) => row.id === "cat-labor-wage") ?? categories.find((row) => row.id === WAGE_CATEGORY_ID);
    if (!category) throw new ServiceError("Create a Labor expense category before recording wages.");
    await expenseService.create(
      {
        projectId: input.projectId,
        categoryId: category.id,
        title: `${monthly ? "Salary" : "Wages"}, ${person.name}`,
        description: "",
        payeeType: "laborer",
        employeeId: person.id,
        itemName: "",
        quantity: input.units,
        unit: monthly ? "Month" : "Day",
        unitPrice: input.rate,
        date: input.date,
        voucherNumber: "",
        images: [],
        notes: input.notes,
      },
      { amount: input.paidAmount, method: input.method, reference: "" },
    );
  },
};

export const userService = {
  async save(input: UserInput, id?: string): Promise<void> {
    assertCan("users", id ? "edit" : "create");
    const { users, settings } = getDb();
    if (users.some((row) => row.id !== id && row.email.toLowerCase() === input.email.toLowerCase())) {
      throw new ServiceError(`${input.email} already belongs to another user.`);
    }
    if (id === settings.currentUserId && !input.active) throw new ServiceError("You cannot deactivate the account you are using.");
    const existing = id ? findOrFail(users, id, "user") : undefined;
    assertAdminRemains(id, input);
    await commit([
      { type: "put", collection: "users", record: { ...existing, ...input, id: existing?.id ?? newId("usr") } },
      logEntry({ action: existing ? "updated" : "created", module: "users", record: input.name, description: existing ? "Edited user access" : "Created a user" }),
    ]);
  },

  async remove(id: string): Promise<void> {
    assertCan("users", "delete");
    const { users, settings } = getDb();
    const record = findOrFail(users, id, "user");
    if (id === settings.currentUserId) throw new ServiceError("You cannot delete the account you are using.");
    assertAdminRemains(id);
    await commit([
      { type: "delete", collection: "users", id },
      logEntry({ action: "deleted", module: "users", record: record.name, description: "Deleted a user" }),
    ]);
  },

  async saveRole(input: RoleInput, id?: string): Promise<void> {
    assertCan("users", id ? "edit" : "create");
    const { roles } = getDb();
    if (roles.some((row) => row.id !== id && row.name.toLowerCase() === input.name.toLowerCase())) {
      throw new ServiceError(`A role named ${input.name} already exists.`);
    }
    if (id === "role-super-admin") throw new ServiceError("Super Admin always has full access and cannot be changed.");
    const existing = id ? findOrFail(roles, id, "role") : undefined;
    await commit([
      { type: "put", collection: "roles", record: { ...input, id: existing?.id ?? newId("role"), system: existing?.system ?? false } },
      logEntry({ action: existing ? "updated" : "created", module: "users", record: input.name, description: existing ? "Changed role permissions" : "Created a role" }),
    ]);
  },

  async removeRole(id: string): Promise<void> {
    assertCan("users", "delete");
    const { roles, users } = getDb();
    const record = findOrFail(roles, id, "role");
    if (record.system) throw new ServiceError(`${record.name} is a default role and cannot be deleted.`);
    if (users.some((row) => row.roleId === id)) throw new ServiceError(`Move the users in ${record.name} to another role first.`);
    await commit([
      { type: "delete", collection: "roles", id },
      logEntry({ action: "deleted", module: "users", record: record.name, description: "Deleted a role" }),
    ]);
  },
};

/** Someone must always be able to manage access. */
function assertAdminRemains(changedId?: string, next?: UserInput) {
  const isAdmin = (user: { roleId: string; active: boolean }) => user.roleId === "role-super-admin" && user.active;
  const others = getDb().users.some((user) => user.id !== changedId && isAdmin(user));
  if (!others && !(next && isAdmin(next))) throw new ServiceError("At least one active Super Admin is required.");
}
