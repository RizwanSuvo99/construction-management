import { refresh } from "@/store/database-store";
import type { AttendanceStatus, Employee, PaymentMethod, Role, User } from "@/types";
import { api } from "./api";

export type EmployeeInput = Omit<Employee, "id" | "code">;
export type UserInput = Omit<User, "id" | "lastActiveAt" | "photo" | "hasPassword">;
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

/** Lets one person choose their password, once. */
export interface PasswordLink {
  token: string;
  expiresAt: string;
}

export const employeeService = {
  async save({ photo, ...input }: EmployeeInput, id?: string): Promise<void> {
    const body = { ...input, photoId: photo?.id };
    await (id ? api.put(`/employees/${id}`, body) : api.post("/employees", body));
    await refresh("employees");
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/employees/${id}`);
    await refresh("employees", "attendance", "projects");
  },

  async markAttendance(entries: { employeeId: string; projectId: string; status: AttendanceStatus }[], date: string): Promise<void> {
    await api.put("/attendance", { date, entries });
    await refresh("attendance");
  },

  /** Wages are ordinary bills under Labor, so they reach every total exactly once. */
  async recordWage({ employeeId, ...input }: WageInput): Promise<void> {
    await api.post(`/employees/${employeeId}/wages`, input);
    await refresh("expenses", "payments");
  },
};

export const userService = {
  /** Creating someone returns the link they use to choose a password. */
  async create(input: UserInput): Promise<{ user: User; passwordLink: PasswordLink }> {
    const created = await api.post<{ user: User; passwordLink: PasswordLink }>("/users", input);
    await refresh("users");
    return created;
  },

  async update(id: string, input: UserInput): Promise<void> {
    await api.put(`/users/${id}`, input);
    await refresh("users");
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/users/${id}`);
    await refresh("users");
  },

  async createPasswordLink(id: string): Promise<PasswordLink> {
    const link = await api.post<PasswordLink>(`/users/${id}/password-link`);
    await refresh();
    return link;
  },

  async saveRole(input: RoleInput, id?: string): Promise<void> {
    await (id ? api.put(`/roles/${id}`, input) : api.post("/roles", input));
    await refresh("roles");
  },

  async removeRole(id: string): Promise<void> {
    await api.delete(`/roles/${id}`);
    await refresh("roles");
  },
};
