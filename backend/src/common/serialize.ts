import type { Prisma } from "../generated/prisma/client.js";
import { isoOrUndefined, toIso } from "./dates.js";

/** Database rows as the API sends them: plain numbers, `yyyy-MM-dd` dates, no empty keys. */

const num = (value: Prisma.Decimal | null) => (value === null ? 0 : Number(value));
const opt = <T>(value: T | null) => value ?? undefined;

export const FILE = { id: true, name: true, mimeType: true, size: true, storageKey: true } satisfies Prisma.AttachmentSelect;
type FileRow = Prisma.AttachmentGetPayload<{ select: typeof FILE }>;
export const toFile = (row: FileRow) => ({ id: row.id, name: row.name, mimeType: row.mimeType, size: row.size, url: row.storageKey ? `/api/v1/files/${row.id}` : undefined });
const fileOrNone = (row: FileRow | null) => (row ? toFile(row) : undefined);
const files = { select: FILE, orderBy: { createdAt: "asc" } } satisfies Prisma.Project$landDocumentsArgs;

export const PROJECT = { cover: { select: FILE }, landDocuments: files } satisfies Prisma.ProjectInclude;
export const toProject = (row: Prisma.ProjectGetPayload<{ include: typeof PROJECT }>) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  type: row.type,
  description: row.description,
  cover: fileOrNone(row.cover),
  status: row.status,
  archived: row.archived,
  location: { division: row.division, district: row.district, upazila: row.upazila, union: row.union, area: row.area, address: row.address, latitude: opt(row.latitude), longitude: opt(row.longitude) },
  land: {
    area: num(row.landArea),
    unit: row.landUnit,
    purchasePrice: num(row.landPurchasePrice),
    registrationCost: num(row.landRegistrationCost),
    developmentCost: num(row.landDevelopmentCost),
    ownership: row.landOwnership,
    documents: row.landDocuments.map(toFile),
  },
  budget: { land: num(row.budgetLand), construction: num(row.budgetConstruction), additional: num(row.budgetAdditional) },
  investmentNotes: row.investmentNotes,
  startDate: toIso(row.startDate),
  expectedEndDate: toIso(row.expectedEndDate),
  actualEndDate: isoOrUndefined(row.actualEndDate),
  managerId: opt(row.managerId),
});

export const toStage = (row: Prisma.StageGetPayload<object>) => ({
  id: row.id,
  projectId: row.projectId,
  name: row.name,
  order: row.order,
  startDate: isoOrUndefined(row.startDate),
  expectedEndDate: isoOrUndefined(row.expectedEndDate),
  actualEndDate: isoOrUndefined(row.actualEndDate),
  percent: num(row.percent),
  status: row.status,
  description: row.description,
});

export const PROGRESS = { photos: files } satisfies Prisma.ProgressUpdateInclude;
export const toProgress = (row: Prisma.ProgressUpdateGetPayload<{ include: typeof PROGRESS }>) => ({
  id: row.id,
  projectId: row.projectId,
  stageId: row.stageId,
  percent: num(row.percent),
  date: toIso(row.date),
  notes: row.notes,
  photos: row.photos.map(toFile),
  authorId: row.authorId,
});

export const toCategory = (row: Prisma.ExpenseCategoryGetPayload<object>) => ({ id: row.id, name: row.name, description: row.description, icon: row.icon, color: row.color, parentId: opt(row.parentId), active: row.active });

export const EXPENSE = { voucher: { select: FILE }, images: files } satisfies Prisma.ExpenseInclude;
export const toExpense = (row: Prisma.ExpenseGetPayload<{ include: typeof EXPENSE }>) => ({
  id: row.id,
  number: row.number,
  projectId: row.projectId,
  categoryId: row.categoryId,
  title: row.title,
  description: row.description,
  payeeType: row.payeeType,
  supplierId: opt(row.supplierId),
  employeeId: opt(row.employeeId),
  payeeName: opt(row.payeeName),
  materialId: opt(row.materialId),
  itemName: row.itemName,
  quantity: num(row.quantity),
  unit: row.unit,
  unitPrice: num(row.unitPrice),
  amount: num(row.amount),
  date: toIso(row.date),
  dueDate: isoOrUndefined(row.dueDate),
  voucherNumber: row.voucherNumber,
  voucher: fileOrNone(row.voucher),
  images: row.images.map(toFile),
  notes: row.notes,
});

export const toPayment = (row: Prisma.PaymentGetPayload<object>) => ({ id: row.id, number: row.number, expenseId: row.expenseId, amount: num(row.amount), date: toIso(row.date), method: row.method, reference: row.reference, notes: row.notes });

export const INVESTMENT = { document: { select: FILE } } satisfies Prisma.InvestmentInclude;
export const toInvestment = (row: Prisma.InvestmentGetPayload<{ include: typeof INVESTMENT }>) => ({
  id: row.id,
  number: row.number,
  projectId: row.projectId,
  purpose: row.purpose,
  source: row.source,
  amount: num(row.amount),
  date: toIso(row.date),
  method: row.method,
  reference: row.reference,
  document: fileOrNone(row.document),
  notes: row.notes,
});

export const toMaterial = (row: Prisma.MaterialGetPayload<object>) => ({ id: row.id, name: row.name, category: row.category, unit: row.unit, expenseCategoryId: row.expenseCategoryId, reorderLevel: num(row.reorderLevel), notes: row.notes });

export const toMovement = (row: Prisma.StockMovementGetPayload<object>) => ({
  id: row.id,
  materialId: row.materialId,
  projectId: row.projectId,
  type: row.type,
  quantity: num(row.quantity),
  unitPrice: row.unitPrice === null ? undefined : num(row.unitPrice),
  expenseId: opt(row.expenseId),
  date: toIso(row.date),
  note: row.note,
});

export const toSupplier = (row: Prisma.SupplierGetPayload<object>) => ({ id: row.id, name: row.name, company: row.company, phone: row.phone, email: row.email, address: row.address, businessType: row.businessType, contactPerson: row.contactPerson, notes: row.notes });

export const EMPLOYEE = { photo: { select: FILE } } satisfies Prisma.EmployeeInclude;
export const toEmployee = (row: Prisma.EmployeeGetPayload<{ include: typeof EMPLOYEE }>) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  phone: row.phone,
  address: row.address,
  designation: row.designation,
  projectId: opt(row.projectId),
  joiningDate: toIso(row.joiningDate),
  wageType: row.wageType,
  wage: num(row.wage),
  status: row.status,
  photo: fileOrNone(row.photo),
});

export const toAttendance = (row: { id: string; employeeId: string; projectId: string; date: Date; status: string }) => ({ id: row.id, employeeId: row.employeeId, projectId: row.projectId, date: toIso(row.date), status: row.status });

export const DOCUMENT = { file: { select: FILE } } satisfies Prisma.DocumentInclude;
export const toDocument = (row: Prisma.DocumentGetPayload<{ include: typeof DOCUMENT }>) => ({
  id: row.id,
  title: row.title,
  type: row.type,
  projectId: row.projectId,
  expenseId: opt(row.expenseId),
  file: toFile(row.file),
  uploadedAt: toIso(row.uploadedAt),
  uploadedBy: row.uploadedById,
  notes: row.notes,
});

export const ROLE = { permissions: true } satisfies Prisma.RoleInclude;
export const toRole = (row: Prisma.RoleGetPayload<{ include: typeof ROLE }>) => {
  const modules = new Map<string, string[]>();
  for (const { module, action } of row.permissions) modules.set(module, [...(modules.get(module) ?? []), action]);
  return { id: row.id, name: row.name, description: row.description, system: row.system, permissions: [...modules].map(([module, actions]) => ({ module, actions })) };
};

export const USER = { photo: { select: FILE }, projects: { select: { projectId: true } } } satisfies Prisma.UserInclude;
/** Never includes the password hash; `hasPassword` says whether the person can sign in yet. */
export const toUser = (row: Prisma.UserGetPayload<{ include: typeof USER }>) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone,
  roleId: row.roleId,
  active: row.active,
  allProjects: row.allProjects,
  projectIds: row.projects.map((item) => item.projectId),
  lastActiveAt: row.lastActiveAt?.toISOString(),
  photo: fileOrNone(row.photo),
  hasPassword: row.passwordHash !== null,
});

export const toActivity = (row: Prisma.ActivityLogGetPayload<object>) => ({ id: row.id, userId: row.userId, action: row.action, module: row.module, record: row.record, projectId: opt(row.projectId), description: row.description, at: row.at.toISOString() });

export const SETTINGS = { logo: { select: FILE } } satisfies Prisma.SettingsInclude;
export const toSettings = (row: Prisma.SettingsGetPayload<{ include: typeof SETTINGS }>) => ({
  company: { name: row.companyName, tagline: row.companyTagline, phone: row.companyPhone, email: row.companyEmail, address: row.companyAddress, registration: row.companyRegistration, logo: fileOrNone(row.logo) },
  currency: { code: row.currencyCode, symbol: row.currencySymbol, grouping: row.currencyGrouping, decimals: row.currencyDecimals },
  dateFormat: row.dateFormat,
  landUnit: row.landUnit,
  units: row.units,
  projectTypes: row.projectTypes,
  divisions: row.divisions,
  customUpazilas: row.customUpazilas as Record<string, string[]>,
  notifications: { enabled: row.alertsEnabled as Record<string, boolean>, budgetThreshold: row.budgetThreshold, dueWithinDays: row.dueWithinDays, deadlineWithinDays: row.deadlineWithinDays },
});
