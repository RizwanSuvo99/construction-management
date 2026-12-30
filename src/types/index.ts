/**
 * Domain model, in the shape the API sends it. Nothing in here depends on React.
 *
 * Money is always a plain number of BDT. Dates are ISO `yyyy-MM-dd` strings,
 * timestamps are full ISO strings.
 */

export interface Entity {
  id: string;
}

/* ------------------------------------------------------------------ files */

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  /** Address of the file on the server. Sample records have none. */
  url?: string;
}

/* --------------------------------------------------------------- projects */

export type ProjectStatus = "planning" | "active" | "on-hold" | "completed";
export type LandUnit = "Decimal" | "Katha" | "Bigha" | "Acre" | "Square Feet";

export interface ProjectLocation {
  division: string;
  district: string;
  upazila: string;
  union: string;
  area: string;
  address: string;
  latitude?: number;
  longitude?: number;
}

export interface LandInformation {
  area: number;
  unit: LandUnit;
  purchasePrice: number;
  registrationCost: number;
  developmentCost: number;
  ownership: string;
  documents: Attachment[];
}

export interface ProjectBudget {
  land: number;
  construction: number;
  additional: number;
}

export interface Project extends Entity {
  code: string;
  name: string;
  type: string;
  description: string;
  cover?: Attachment;
  status: ProjectStatus;
  archived: boolean;
  location: ProjectLocation;
  land: LandInformation;
  budget: ProjectBudget;
  investmentNotes: string;
  startDate: string;
  expectedEndDate: string;
  actualEndDate?: string;
  managerId?: string;
}

/* --------------------------------------------------------------- expenses */

export interface ExpenseCategory extends Entity {
  name: string;
  description: string;
  icon: string;
  color: string;
  /** Set for subcategories. */
  parentId?: string;
  active: boolean;
}

export type PayeeType = "supplier" | "laborer" | "contractor" | "other";
export type PaymentMethod =
  | "Cash"
  | "Bank transfer"
  | "Cheque"
  | "bKash"
  | "Nagad"
  | "Pay order";
/** Always derived from the bill total and its payments; never stored. */
export type PaymentStatus = "paid" | "partial" | "unpaid";

/** A bill. What has been paid against it lives in `Payment`, not here. */
export interface Expense extends Entity {
  number: string;
  projectId: string;
  categoryId: string;
  title: string;
  description: string;
  payeeType: PayeeType;
  supplierId?: string;
  employeeId?: string;
  /** Contractor or other payee without a master record. */
  payeeName?: string;
  /** Set when the bill brings stock into inventory. */
  materialId?: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  amount: number;
  date: string;
  dueDate?: string;
  voucherNumber: string;
  voucher?: Attachment;
  images: Attachment[];
  notes: string;
}

/* ---------------------------------------------------------------- finance */

export type InvestmentPurpose = "land" | "construction";

/** Money put into a project by owners, partners or lenders. */
export interface Investment extends Entity {
  number: string;
  projectId: string;
  purpose: InvestmentPurpose;
  source: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  reference: string;
  document?: Attachment;
  notes: string;
}

/** Money leaving a project against one bill. */
export interface Payment extends Entity {
  number: string;
  expenseId: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

/* -------------------------------------------------------------- inventory */

export interface Material extends Entity {
  name: string;
  category: string;
  unit: string;
  /** Expense category that purchases of this material are booked under. */
  expenseCategoryId: string;
  /** Per-project stock level that triggers a low-stock warning. */
  reorderLevel: number;
  notes: string;
}

export type InventoryTransactionType = "purchase" | "usage" | "adjustment";

export interface InventoryTransaction extends Entity {
  materialId: string;
  projectId: string;
  type: InventoryTransactionType;
  /** Signed: positive adds to stock, negative removes from it. */
  quantity: number;
  /** Purchases only. */
  unitPrice?: number;
  /** Purchases only: the bill that carries the cost. */
  expenseId?: string;
  date: string;
  note: string;
}

/* -------------------------------------------------------------- suppliers */

export interface Supplier extends Entity {
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  businessType: string;
  contactPerson: string;
  notes: string;
}

/* -------------------------------------------------------------- workforce */

export type Designation =
  | "Project Manager"
  | "Site Engineer"
  | "Supervisor"
  | "Mason"
  | "Laborer"
  | "Electrician"
  | "Plumber"
  | "Other Worker";
export type EmploymentStatus = "active" | "on-leave" | "inactive";
export type WageType = "monthly" | "daily";

export interface Employee extends Entity {
  code: string;
  name: string;
  phone: string;
  address: string;
  designation: Designation;
  projectId?: string;
  joiningDate: string;
  wageType: WageType;
  wage: number;
  status: EmploymentStatus;
  photo?: Attachment;
}

export type AttendanceStatus = "present" | "half-day" | "absent" | "leave";

export interface AttendanceRecord extends Entity {
  employeeId: string;
  projectId: string;
  date: string;
  status: AttendanceStatus;
}

/* -------------------------------------------------------------- documents */

export type DocumentType =
  | "Land Deed"
  | "Ownership Document"
  | "Construction Agreement"
  | "Government Approval"
  | "Purchase Voucher"
  | "Supplier Bill"
  | "Payment Receipt"
  | "Project Drawing"
  | "Other Document";

export interface ProjectDocument extends Entity {
  title: string;
  type: DocumentType;
  projectId: string;
  expenseId?: string;
  file: Attachment;
  uploadedAt: string;
  uploadedBy: string;
  notes: string;
}

/* --------------------------------------------------------------- progress */

export type StageStatus = "not-started" | "in-progress" | "completed" | "delayed";

export interface ProjectStage extends Entity {
  projectId: string;
  name: string;
  order: number;
  startDate?: string;
  expectedEndDate?: string;
  actualEndDate?: string;
  percent: number;
  status: StageStatus;
  description: string;
}

export interface ProjectProgress extends Entity {
  projectId: string;
  stageId: string;
  percent: number;
  date: string;
  notes: string;
  photos: Attachment[];
  authorId: string;
}

/* ------------------------------------------------------------------ users */

export type PermissionAction = "view" | "create" | "edit" | "delete" | "export";
export type ModuleKey =
  | "dashboard"
  | "projects"
  | "expenses"
  | "finance"
  | "materials"
  | "suppliers"
  | "workforce"
  | "documents"
  | "reports"
  | "users"
  | "settings";

export interface Permission {
  module: ModuleKey;
  actions: PermissionAction[];
}

export interface Role extends Entity {
  name: string;
  description: string;
  system: boolean;
  permissions: Permission[];
}

export interface User extends Entity {
  name: string;
  email: string;
  phone: string;
  roleId: string;
  active: boolean;
  allProjects: boolean;
  projectIds: string[];
  lastActiveAt?: string;
  photo?: Attachment;
  /** False until the person has chosen a password from their link. */
  hasPassword: boolean;
}

/* --------------------------------------------------------------- activity */

export type ActivityAction =
  | "created"
  | "updated"
  | "deleted"
  | "archived"
  | "restored"
  | "paid"
  | "uploaded"
  | "recorded";

export interface ActivityLog extends Entity {
  userId: string;
  action: ActivityAction;
  module: ModuleKey;
  record: string;
  projectId?: string;
  description: string;
  at: string;
}

export type NotificationKind =
  | "payment-due"
  | "payment-overdue"
  | "budget"
  | "low-stock"
  | "deadline"
  | "progress";

/** Derived from live data; only the read ids are stored. */
export interface AppNotification extends Entity {
  kind: NotificationKind;
  title: string;
  detail: string;
  href: string;
  date: string;
  severity: "info" | "warning" | "danger";
}

/* --------------------------------------------------------------- settings */

export type DateFormat = "d MMM yyyy" | "dd/MM/yyyy" | "yyyy-MM-dd" | "MMM d, yyyy";
export type NumberGrouping = "lakh" | "international";

export interface Settings {
  company: {
    name: string;
    tagline: string;
    phone: string;
    email: string;
    address: string;
    registration: string;
    logo?: Attachment;
  };
  currency: { code: string; symbol: string; grouping: NumberGrouping; decimals: 0 | 2 };
  dateFormat: DateFormat;
  landUnit: LandUnit;
  units: string[];
  projectTypes: string[];
  /** Divisions offered when creating a project. */
  divisions: string[];
  /** Extra upazilas or thanas, keyed by district. */
  customUpazilas: Record<string, string[]>;
  notifications: {
    enabled: Record<NotificationKind, boolean>;
    budgetThreshold: number;
    dueWithinDays: number;
    deadlineWithinDays: number;
  };
  currentUserId: string;
  readNotificationIds: string[];
}

/* --------------------------------------------------------------- database */

export interface Collections {
  projects: Project;
  categories: ExpenseCategory;
  expenses: Expense;
  investments: Investment;
  payments: Payment;
  materials: Material;
  inventory: InventoryTransaction;
  suppliers: Supplier;
  employees: Employee;
  attendance: AttendanceRecord;
  documents: ProjectDocument;
  stages: ProjectStage;
  progress: ProjectProgress;
  users: User;
  roles: Role;
  activity: ActivityLog;
}

export type CollectionName = keyof Collections;

/** Who is signed in and what the server allows them beyond their role. */
export interface Session {
  /** The Super Admin behind the screen while they view the app as someone else. */
  viewer?: { id: string; name: string };
  /** People a Super Admin can view the app as. Empty for everyone else. */
  viewAs: { id: string; name: string; role: string }[];
  /** Whether the server lets the sample data be restored. */
  sampleReset: boolean;
  /** Changes when the user's permissions or projects do. */
  access: string;
}

export type Database = { [K in CollectionName]: Collections[K][] } & {
  settings: Settings;
  session: Session;
  /** Money invested in each project, also for roles that may not list the investments themselves. */
  capital: { projectId: string; purpose: InvestmentPurpose; amount: number }[];
};
