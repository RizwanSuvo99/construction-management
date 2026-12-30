import { fromIso, dateOrNull } from "../common/dates.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Tx } from "../prisma/prisma.service.js";
import type { Attachment, Database } from "./types.js";

/** Sample times are written in Dhaka time. None may lie in the future. */
export const sampleTime = (text: string) => new Date(Math.min(Date.parse(`${text}+06:00`), Date.now()));

/** Default roles that are missing are added. Existing ones keep whatever an administrator changed. */
export async function insertRoles(tx: Tx, roles: Database["roles"]) {
  const existing = new Set((await tx.role.findMany({ select: { id: true } })).map((role) => role.id));
  for (const [index, { permissions, ...role }] of roles.entries()) {
    if (existing.has(role.id)) continue;
    // A millisecond apart, so they are always listed in this order.
    await tx.role.create({ data: { ...role, createdAt: new Date(Date.now() - roles.length + index), permissions: { create: permissions.flatMap(({ module, actions }) => actions.map((action) => ({ module, action }))) } } });
  }
}

export const insertCategories = async (tx: Tx, categories: Database["categories"]) => {
  // Main categories first: subcategories point to them.
  for (const rows of [categories.filter((row) => !row.parentId), categories.filter((row) => row.parentId)]) await tx.expenseCategory.createMany({ data: rows });
};

export async function writeSettings(tx: Tx, settings: Database["settings"]) {
  const { company, currency, notifications, ...plain } = settings;
  const data = {
    ...plain,
    companyName: company.name,
    companyTagline: company.tagline,
    companyPhone: company.phone,
    companyEmail: company.email,
    companyAddress: company.address,
    companyRegistration: company.registration,
    logoId: null,
    currencyCode: currency.code,
    currencySymbol: currency.symbol,
    currencyGrouping: currency.grouping,
    currencyDecimals: currency.decimals,
    alertsEnabled: notifications.enabled,
    budgetThreshold: notifications.budgetThreshold,
    dueWithinDays: notifications.dueWithinDays,
    deadlineWithinDays: notifications.deadlineWithinDays,
  };
  await tx.settings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
}

/** Removes every record except people, roles and settings. */
export async function clearBooks(tx: Tx) {
  await tx.activityLog.deleteMany();
  await tx.notificationRead.deleteMany();
  await tx.document.deleteMany();
  await tx.attendance.deleteMany();
  await tx.stockMovement.deleteMany();
  await tx.payment.deleteMany();
  await tx.expense.deleteMany();
  await tx.investment.deleteMany();
  await tx.project.deleteMany();
  await tx.employee.deleteMany();
  await tx.material.deleteMany();
  await tx.supplier.deleteMany();
  await tx.expenseCategory.deleteMany();
  await tx.counter.deleteMany();
}

/** Writes the sample books into empty tables. Work by people who do not exist here is credited to `fallbackUserId`. */
export async function insertBooks(tx: Tx, books: Database, fallbackUserId: string) {
  const people = new Set((await tx.user.findMany({ select: { id: true } })).map((user) => user.id));
  const person = (id: string) => (people.has(id) ? id : fallbackUserId);
  const files: Prisma.AttachmentCreateManyInput[] = [];
  const file = (item: Attachment | undefined) => {
    if (!item) return null;
    files.push({ id: item.id, name: item.name, mimeType: item.mimeType, size: item.size });
    return item.id;
  };
  const expenses = books.expenses.map(({ voucher, images: _, ...row }) => ({ ...row, voucherId: file(voucher), date: fromIso(row.date), dueDate: dateOrNull(row.dueDate) }));
  const documents = books.documents.map(({ file: item, uploadedBy, ...row }) => ({ ...row, fileId: file(item) ?? "", uploadedById: person(uploadedBy), uploadedAt: fromIso(row.uploadedAt) }));

  await tx.attachment.deleteMany({ where: { id: { in: files.map((item) => item.id ?? "") } } });
  await tx.attachment.createMany({ data: files });
  await insertCategories(tx, books.categories);
  await tx.supplier.createMany({ data: books.suppliers });
  await tx.material.createMany({ data: books.materials });
  await tx.project.createMany({
    data: books.projects.map(({ location, land, budget, managerId: _, cover: __, ...row }) => ({
      ...row,
      ...location,
      landArea: land.area,
      landUnit: land.unit,
      landPurchasePrice: land.purchasePrice,
      landRegistrationCost: land.registrationCost,
      landDevelopmentCost: land.developmentCost,
      landOwnership: land.ownership,
      budgetLand: budget.land,
      budgetConstruction: budget.construction,
      budgetAdditional: budget.additional,
      startDate: fromIso(row.startDate),
      expectedEndDate: fromIso(row.expectedEndDate),
      actualEndDate: dateOrNull(row.actualEndDate),
    })),
  });
  await tx.employee.createMany({ data: books.employees.map(({ photo: _, ...row }) => ({ ...row, joiningDate: fromIso(row.joiningDate) })) });
  // Employees point to projects and projects to their manager, so managers are filled in last.
  for (const { id, managerId } of books.projects) if (managerId) await tx.project.update({ where: { id }, data: { managerId } });

  await tx.stage.createMany({ data: books.stages.map((row) => ({ ...row, startDate: dateOrNull(row.startDate), expectedEndDate: dateOrNull(row.expectedEndDate), actualEndDate: dateOrNull(row.actualEndDate) })) });
  await tx.progressUpdate.createMany({ data: books.progress.map(({ photos: _, authorId, ...row }) => ({ ...row, authorId: person(authorId), date: fromIso(row.date) })) });
  await tx.expense.createMany({ data: expenses });
  await tx.payment.createMany({ data: books.payments.map((row) => ({ ...row, date: fromIso(row.date) })) });
  await tx.investment.createMany({ data: books.investments.map(({ document: _, ...row }) => ({ ...row, date: fromIso(row.date) })) });
  await tx.stockMovement.createMany({ data: books.inventory.map((row) => ({ ...row, date: fromIso(row.date) })) });
  await tx.attendance.createMany({ data: books.attendance.map((row) => ({ ...row, date: fromIso(row.date) })) });
  await tx.document.createMany({ data: documents });
  await tx.activityLog.createMany({ data: books.activity.map((row) => ({ ...row, userId: person(row.userId), at: sampleTime(row.at) })) });

  const highest = (numbers: string[]) => numbers.reduce((max, text) => Math.max(max, Number(text.split("-").pop()) || 0), 0);
  const series = { EXP: books.expenses.map((row) => row.number), PAY: books.payments.map((row) => row.number), INV: books.investments.map((row) => row.number), NL: books.employees.map((row) => row.code) };
  await tx.counter.createMany({ data: Object.entries(series).map(([name, numbers]) => ({ series: name, value: highest(numbers) })) });
}
