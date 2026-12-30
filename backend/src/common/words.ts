/** The fixed choices, in the same words the database and the web app use. */
export const MODULES = ["dashboard", "projects", "expenses", "finance", "materials", "suppliers", "workforce", "documents", "reports", "users", "settings"] as const;
export type ModuleKey = (typeof MODULES)[number];
export const ACTIONS = ["view", "create", "edit", "delete", "export"] as const;
export type PermissionAction = (typeof ACTIONS)[number];

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  expenses: "Expenses",
  finance: "Financial management",
  materials: "Materials & inventory",
  suppliers: "Suppliers",
  workforce: "Employees & workforce",
  documents: "Documents",
  reports: "Reports & analytics",
  users: "User management",
  settings: "Settings",
};
export const ACTION_LABELS: Record<PermissionAction, string> = { view: "View", create: "Create", edit: "Edit", delete: "Delete", export: "Export" };

export const PROJECT_STATUSES = ["planning", "active", "on-hold", "completed"] as const;
export const LAND_UNITS = ["Decimal", "Katha", "Bigha", "Acre", "Square Feet"] as const;
export const PAYEE_TYPES = ["supplier", "laborer", "contractor", "other"] as const;
export const PAYMENT_METHODS = ["Cash", "Bank transfer", "Cheque", "bKash", "Nagad", "Pay order"] as const;
export const PAYMENT_STATUSES = ["paid", "partial", "unpaid"] as const;
export const PURPOSES = ["land", "construction"] as const;
export const DESIGNATIONS = ["Project Manager", "Site Engineer", "Supervisor", "Mason", "Laborer", "Electrician", "Plumber", "Other Worker"] as const;
export const EMPLOYMENT_STATUSES = ["active", "on-leave", "inactive"] as const;
export const WAGE_TYPES = ["monthly", "daily"] as const;
export const ATTENDANCE_STATUSES = ["present", "half-day", "absent", "leave"] as const;
export const DOCUMENT_TYPES = ["Land Deed", "Ownership Document", "Construction Agreement", "Government Approval", "Purchase Voucher", "Supplier Bill", "Payment Receipt", "Project Drawing", "Other Document"] as const;
export const ACTIVITY_ACTIONS = ["created", "updated", "deleted", "archived", "restored", "paid", "uploaded", "recorded"] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];
export const ALERT_KINDS = ["payment-due", "payment-overdue", "budget", "low-stock", "deadline", "progress"] as const;
export const DATE_FORMATS = ["d MMM yyyy", "dd/MM/yyyy", "yyyy-MM-dd", "MMM d, yyyy"] as const;

/** Construction sequence, with each stage's share of total physical progress. */
export const STAGES = [
  { name: "Land Acquisition", weight: 5 },
  { name: "Site Preparation", weight: 5 },
  { name: "Foundation", weight: 15 },
  { name: "Structural Work", weight: 30 },
  { name: "Brickwork", weight: 12 },
  { name: "Electrical Work", weight: 8 },
  { name: "Plumbing", weight: 7 },
  { name: "Finishing", weight: 13 },
  { name: "Final Inspection", weight: 3 },
  { name: "Completion", weight: 2 },
] as const;

/** Records the rules depend on. They are created by the seed and keep these ids. */
export const SUPER_ADMIN_ROLE = "role-super-admin";
export const WAGE_CATEGORY_IDS = ["cat-labor-wage", "cat-labor"];
