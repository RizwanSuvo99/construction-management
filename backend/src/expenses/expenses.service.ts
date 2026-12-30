import { Injectable } from "@nestjs/common";
import { ActivityService } from "../activity/activity.service.js";
import { badRequest, conflict, gone } from "../common/app-error.js";
import { Clock, dateOrNull, fromIso } from "../common/dates.js";
import { Page, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { EXPENSE, toExpense, toPayment } from "../common/serialize.js";
import { FilesService } from "../files/files.service.js";
import { Prisma } from "../generated/prisma/client.js";
import { StockService } from "../materials/stock.service.js";
import { nextNumber, PrismaService, type Tx } from "../prisma/prisma.service.js";
import type { CreateExpenseBody, ExpenseBody, ExpenseQuery, FirstPaymentBody } from "./expenses.dto.js";

const { sql, join, empty } = Prisma;

/** The one definition of a bill total. The web form shows the same sum while typing. */
export const billTotal = (quantity: number, unitPrice: number) => new Prisma.Decimal(quantity).mul(unitPrice).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber();

const SORT = {
  date: sql`e."date"`,
  number: sql`e."number"`,
  title: sql`lower(e."title")`,
  amount: sql`e."amount"`,
  paid: sql`b."paid"`,
  due: sql`b."due"`,
  dueDate: sql`e."dueDate"`,
};

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
    private readonly stock: StockService,
    private readonly clock: Clock,
  ) {}

  /** Written in SQL because paid, due and status are worked out by the BillBalance view. */
  async list(me: Principal, query: ExpenseQuery) {
    const conditions = [sql`true`];
    if (!me.allProjects) conditions.push(sql`e."projectId" = ANY(${[...me.projectIds]})`);
    if (query.projectId) conditions.push(sql`e."projectId" = ${query.projectId}`);
    if (query.categoryId) conditions.push(sql`(e."categoryId" = ${query.categoryId} OR c."parentId" = ${query.categoryId})`);
    if (query.supplierId) conditions.push(sql`e."supplierId" = ${query.supplierId}`);
    if (query.employeeId) conditions.push(sql`e."employeeId" = ${query.employeeId}`);
    if (query.materialId) conditions.push(sql`e."materialId" = ${query.materialId}`);
    if (query.payeeType) conditions.push(sql`e."payeeType" = ${query.payeeType}`);
    if (query.status) conditions.push(sql`b."status" = ${query.status}`);
    if (query.overdue !== undefined) conditions.push(sql`(b."due" > 0 AND e."dueDate" IS NOT NULL AND e."dueDate" < ${this.clock.today()}::date) = ${query.overdue}`);
    if (query.from) conditions.push(sql`e."date" >= ${query.from}::date`);
    if (query.to) conditions.push(sql`e."date" <= ${query.to}::date`);
    for (const word of query.search?.trim().split(/\s+/).filter(Boolean) ?? []) {
      conditions.push(sql`position(lower(${word}) in lower(concat_ws(' ', e."number", e."title", e."voucherNumber", e."itemName", c."name", s."company", w."name", e."payeeName"))) > 0`);
    }
    const { field, direction } = sortOf(query, Object.keys(SORT) as (keyof typeof SORT)[], "-date");
    const { skip, take } = slice(query);
    const from = sql`FROM "Expense" e JOIN "BillBalance" b ON b."expenseId" = e."id" JOIN "ExpenseCategory" c ON c."id" = e."categoryId" LEFT JOIN "Supplier" s ON s."id" = e."supplierId" LEFT JOIN "Employee" w ON w."id" = e."employeeId" WHERE ${join(conditions, " AND ")}`;
    const [found, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; paid: Prisma.Decimal; due: Prisma.Decimal; status: string }[]>`SELECT e."id", b."paid", b."due", b."status" ${from} ORDER BY ${SORT[field]} ${direction === "asc" ? sql`ASC` : sql`DESC`} ${field === "dueDate" ? sql`NULLS LAST` : empty}, e."number" DESC LIMIT ${take} OFFSET ${skip}`,
      this.prisma.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total ${from}`,
    ]);
    const rows = new Map((await this.prisma.expense.findMany({ where: { id: { in: found.map((row) => row.id) } }, include: EXPENSE })).map((row) => [row.id, row]));
    return new Page(
      found.flatMap(({ id, paid, due, status }) => {
        const row = rows.get(id);
        return row ? [{ ...toExpense(row), paid: Number(paid), due: Number(due), status }] : [];
      }),
      total,
      query,
    );
  }

  async find(me: Principal, id: string) {
    const row = await this.prisma.expense.findFirst({ where: { id, ...me.inProjects }, include: { ...EXPENSE, payments: { orderBy: { date: "asc" } } } });
    if (!row) throw gone("expense");
    const payments = row.payments.map(toPayment);
    const paid = row.payments.reduce((sum, payment) => sum.add(payment.amount), new Prisma.Decimal(0));
    return { ...toExpense(row), payments, paid: paid.toNumber(), due: Prisma.Decimal.max(0, row.amount.sub(paid)).toNumber() };
  }

  private async columns(tx: Tx, me: Principal, body: ExpenseBody, id: string) {
    me.assertProject(body.projectId);
    if (body.dueDate && body.dueDate < body.date) throw badRequest("The due date is before the bill date");
    const missing = async (count: Promise<number>, label: string) => {
      if (!(await count)) throw gone(label);
    };
    await missing(tx.project.count({ where: { id: body.projectId } }), "project");
    await missing(tx.expenseCategory.count({ where: { id: body.categoryId } }), "category");
    // Only the payee that fits the chosen type is kept.
    const supplierId = body.payeeType === "supplier" ? body.supplierId : undefined;
    const employeeId = body.payeeType === "laborer" ? body.employeeId : undefined;
    const payeeName = body.payeeType === "contractor" || body.payeeType === "other" ? body.payeeName : undefined;
    if (!supplierId && !employeeId && !payeeName) throw badRequest("Enter who is being paid");
    if (supplierId) await missing(tx.supplier.count({ where: { id: supplierId } }), "supplier");
    if (employeeId) await missing(tx.employee.count({ where: { id: employeeId } }), "employee");
    if (body.materialId) {
      const material = await tx.material.findUnique({ where: { id: body.materialId } });
      if (!material) throw gone("material");
      if (material.unit !== body.unit) throw badRequest("{0} is stocked by the {1}, so the bill must use that unit.", material.name, material.unit);
    }
    await this.files.check(tx, me, [body.voucherId], { voucherOf: { id } });
    return {
      projectId: body.projectId,
      categoryId: body.categoryId,
      title: body.title,
      description: body.description,
      payeeType: body.payeeType,
      supplierId: supplierId ?? null,
      employeeId: employeeId ?? null,
      payeeName: payeeName || null,
      materialId: body.materialId ?? null,
      itemName: body.itemName,
      quantity: body.quantity,
      unit: body.unit,
      unitPrice: body.unitPrice,
      amount: billTotal(body.quantity, body.unitPrice),
      date: fromIso(body.date),
      dueDate: dateOrNull(body.dueDate),
      voucherNumber: body.voucherNumber,
      voucherId: body.voucherId ?? null,
      notes: body.notes,
    };
  }

  create(me: Principal, body: CreateExpenseBody) {
    return this.prisma.$transaction((tx) => this.createIn(tx, me, body, body.firstPayment));
  }

  /** Also used for wages, which are ordinary bills. */
  async createIn(tx: Tx, me: Principal, body: ExpenseBody, firstPayment?: FirstPaymentBody) {
    const data = await this.columns(tx, me, body, "");
    if (firstPayment && firstPayment.amount > data.amount) throw conflict("The paid amount is more than the bill total.");
    const bill = await tx.expense.create({ data: { ...data, number: await nextNumber(tx, "EXP") } });
    await this.files.replaceMany(tx, me, body.imageIds, { expenseId: bill.id });
    await this.stock.syncBill(tx, { ...data, id: bill.id }, bill.id);
    if (firstPayment && firstPayment.amount > 0) {
      await tx.payment.create({ data: { ...firstPayment, number: await nextNumber(tx, "PAY"), expenseId: bill.id, date: data.date, notes: "Paid with the bill" } });
    }
    await this.activity.log(tx, me, { action: "created", module: "expenses", record: bill.title, projectId: bill.projectId, description: `Added bill ${bill.number}` });
    return toExpense(await tx.expense.findUniqueOrThrow({ where: { id: bill.id }, include: EXPENSE }));
  }

  /** The bill, locked so its payments cannot change until the transaction ends. */
  async lockBill(tx: Tx, me: Principal, id: string, label = "expense") {
    await tx.$queryRaw`SELECT 1 FROM "Expense" WHERE "id" = ${id} FOR UPDATE`;
    const bill = await tx.expense.findFirst({ where: { id, ...me.inProjects }, include: { payments: { select: { amount: true } }, images: { select: { id: true } } } });
    if (!bill) throw gone(label);
    return { bill, paid: bill.payments.reduce((sum, payment) => sum.add(payment.amount), new Prisma.Decimal(0)).toNumber() };
  }

  async update(me: Principal, id: string, body: ExpenseBody) {
    const { expense, dropped } = await this.prisma.$transaction(async (tx) => {
      const { bill, paid } = await this.lockBill(tx, me, id);
      const data = await this.columns(tx, me, body, id);
      if (data.amount < paid) throw conflict("The new total is less than what has already been paid. Remove a payment first.");
      await tx.expense.update({ where: { id }, data });
      const images = await this.files.replaceMany(tx, me, body.imageIds, { expenseId: id });
      await this.stock.syncBill(tx, { ...data, id }, id);
      await this.activity.log(tx, me, { action: "updated", module: "expenses", record: data.title, projectId: data.projectId, description: `Edited bill ${bill.number}` });
      return { expense: await tx.expense.findUniqueOrThrow({ where: { id }, include: EXPENSE }), dropped: [bill.voucherId, ...images] };
    });
    await this.files.purge(dropped);
    return toExpense(expense);
  }

  /** Removes the bill with its payments and the stock it brought in. */
  async remove(me: Principal, id: string) {
    const files = await this.prisma.$transaction(async (tx) => {
      const { bill } = await this.lockBill(tx, me, id);
      await this.stock.syncBill(tx, null, id);
      await tx.expense.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "expenses", record: bill.title, projectId: bill.projectId, description: `Deleted bill ${bill.number}` });
      return [bill.voucherId, ...bill.images.map((image) => image.id)];
    });
    await this.files.purge(files);
  }
}
