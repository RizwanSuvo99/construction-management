import type { ModuleKey, Permission, PermissionAction, Role, User } from "./types.js";

const ALL: PermissionAction[] = ["view", "create", "edit", "delete", "export"];
const WRITE: PermissionAction[] = ["view", "create", "edit", "export"];
const READ: PermissionAction[] = ["view"];

const grant = (map: Partial<Record<ModuleKey, PermissionAction[]>>): Permission[] =>
  Object.entries(map).map(([module, actions]) => ({ module: module as ModuleKey, actions }));

export const roles: Role[] = [
  {
    id: "role-super-admin",
    name: "Super Admin",
    description: "Full access to every module and every project.",
    system: true,
    permissions: grant({ dashboard: ALL, projects: ALL, expenses: ALL, finance: ALL, materials: ALL, suppliers: ALL, workforce: ALL, documents: ALL, reports: ALL, users: ALL, settings: ALL }),
  },
  {
    id: "role-project-manager",
    name: "Project Manager",
    description: "Runs assigned projects, records bills and progress.",
    system: true,
    permissions: grant({ dashboard: READ, projects: WRITE, expenses: WRITE, finance: ["view", "export"], materials: ALL, suppliers: WRITE, workforce: WRITE, documents: WRITE, reports: ["view", "export"] }),
  },
  {
    id: "role-accountant",
    name: "Accountant",
    description: "Records bills, investments and payments for all projects.",
    system: true,
    permissions: grant({ dashboard: READ, projects: READ, expenses: ALL, finance: ALL, materials: ["view", "export"], suppliers: WRITE, workforce: ["view", "create", "export"], documents: WRITE, reports: ["view", "export"] }),
  },
  {
    id: "role-site-supervisor",
    name: "Site Supervisor",
    description: "Records stock movement, attendance and site progress.",
    system: true,
    permissions: grant({ dashboard: READ, projects: ["view", "edit"], expenses: ["view", "create"], materials: ["view", "create", "edit"], suppliers: READ, workforce: ["view", "create", "edit"], documents: ["view", "create"] }),
  },
  {
    id: "role-viewer",
    name: "Viewer",
    description: "Read-only access for partners and auditors.",
    system: true,
    permissions: grant({ dashboard: READ, projects: READ, expenses: READ, finance: READ, materials: READ, suppliers: READ, workforce: READ, documents: READ, reports: READ }),
  },
];

type UserRow = [id: string, name: string, email: string, phone: string, role: string, projects: string[] | "all", lastActive: string, active?: boolean];

const USER_ROWS: UserRow[] = [
  ["usr-01", "Anwarul Kabir", "anwarul@nirmanledger.example", "01713-004182", "role-super-admin", "all", "2026-12-28T09:12:00"],
  ["usr-02", "Mahbubur Rahman", "mahbub@nirmanledger.example", "01711-204518", "role-project-manager", ["prj-cumilla", "prj-coxsbazar"], "2026-12-27T17:40:00"],
  ["usr-03", "Farhana Akter", "farhana@nirmanledger.example", "01819-660273", "role-project-manager", ["prj-vatara", "prj-mymensingh"], "2026-12-28T08:35:00"],
  ["usr-04", "Shirin Sultana", "shirin@nirmanledger.example", "01912-337745", "role-accountant", "all", "2026-12-28T10:02:00"],
  ["usr-05", "Abdur Razzak", "razzak@nirmanledger.example", "01724-615097", "role-site-supervisor", ["prj-cumilla"], "2026-12-27T18:20:00"],
  ["usr-06", "Monir Hossain", "monir@nirmanledger.example", "01556-320841", "role-site-supervisor", ["prj-gazipur"], "2026-12-26T16:05:00"],
  ["usr-07", "Tahmina Ahmed", "tahmina@nirmanledger.example", "01730-558126", "role-viewer", ["prj-vatara", "prj-cumilla"], "2026-12-19T21:14:00"],
  ["usr-08", "Zahirul Haque", "zahirul@nirmanledger.example", "01678-902347", "role-accountant", "all", "2026-10-02T11:30:00", false],
];

export const users: User[] = USER_ROWS.map(
  ([id, name, email, phone, roleId, projects, lastActiveAt, active = true]) => ({
    id,
    name,
    email,
    phone,
    roleId,
    active,
    allProjects: projects === "all",
    projectIds: projects === "all" ? [] : projects,
    lastActiveAt,
  }),
);
