import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ActivityService } from "../activity/activity.service.js";
import { conflict, gone } from "../common/app-error.js";
import { fromIso } from "../common/dates.js";
import { Can, ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { INVESTMENT, toInvestment, toPayment } from "../common/serialize.js";
import { Day, Id, Money, OneOf, OptionalDay, OptionalId, OptionalOneOf, OptionalText, Text } from "../common/validation.js";
import { PAYMENT_METHODS, PURPOSES } from "../common/words.js";
import { ExpensesModule } from "../expenses/expenses.module.js";
import { ExpensesService } from "../expenses/expenses.service.js";
import { FilesService } from "../files/files.service.js";
import { Prisma } from "../generated/prisma/client.js";
import { nextNumber, PrismaService } from "../prisma/prisma.service.js";

export class InvestmentBody {
  @Id() projectId: string;
  @OneOf(PURPOSES) purpose: string;
  @Text() source: string;
  @Money(0.01) amount: number;
  @Day() date: string;
  @OneOf(PAYMENT_METHODS) method: string;
  @OptionalText(100) reference: string;
  @OptionalId() documentId?: string;
  @OptionalText(5000) notes: string;
}
export class PaymentBody {
  @Id() expenseId: string;
  @Money(0.01) amount: number;
  @Day() date: string;
  @OneOf(PAYMENT_METHODS) method: string;
  @OptionalText(100) reference: string;
  @OptionalText(5000) notes: string;
}
export class MoneyQuery extends ListQuery {
  @OptionalId() projectId?: string;
  @OptionalOneOf(PAYMENT_METHODS) method?: string;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}
export class InvestmentQuery extends MoneyQuery {
  @OptionalOneOf(PURPOSES) purpose?: string;
}
export class PaymentQuery extends MoneyQuery {
  @OptionalId() expenseId?: string;
}
export class LedgerQuery extends MoneyQuery {
  @OptionalOneOf(["Investment", "Payment"]) type?: string;
}

const during = (query: { from?: string; to?: string }) => (query.from || query.to ? { gte: query.from && fromIso(query.from), lte: query.to && fromIso(query.to) } : undefined);
const { sql, join } = Prisma;

interface LedgerRow {
  id: string;
  number: string;
  date: string;
  projectId: string;
  type: "Investment" | "Payment";
  category: string;
  description: string;
  payee: string | null;
  debit: number;
  credit: number;
  balance: number;
  reference: string;
}

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
    private readonly expenses: ExpensesService,
  ) {}

  async investments(me: Principal, query: InvestmentQuery) {
    const where: Prisma.InvestmentWhereInput = { AND: [me.inProjects, { projectId: query.projectId, purpose: query.purpose, method: query.method, date: during(query) }, searchIn(query.search, (has) => [{ number: has }, { source: has }, { reference: has }, { project: { name: has } }])] };
    const { field, direction } = sortOf(query, ["date", "number", "amount", "source"], "-date");
    const [rows, total] = await Promise.all([this.prisma.investment.findMany({ where, include: INVESTMENT, orderBy: [{ [field]: direction }, { number: "desc" }], ...slice(query) }), this.prisma.investment.count({ where })]);
    return new Page(rows.map(toInvestment), total, query);
  }

  async saveInvestment(me: Principal, body: InvestmentBody, id?: string) {
    me.assertProject(body.projectId);
    const { row, before } = await this.prisma.$transaction(async (tx) => {
      const before = id ? await tx.investment.findFirst({ where: { id, ...me.inProjects } }) : null;
      if (id && !before) throw gone("investment");
      if (!(await tx.project.count({ where: { id: body.projectId } }))) throw gone("project");
      await this.files.check(tx, me, [body.documentId], { investment: { id: id ?? "" } });
      const data = { ...body, date: fromIso(body.date), documentId: body.documentId ?? null };
      const row = id ? await tx.investment.update({ where: { id }, data, include: INVESTMENT }) : await tx.investment.create({ data: { ...data, number: await nextNumber(tx, "INV") }, include: INVESTMENT });
      await this.activity.log(tx, me, { action: id ? "updated" : "created", module: "finance", record: row.source, projectId: row.projectId, description: id ? `Edited investment ${row.number}` : `Recorded investment ${row.number}` });
      return { row, before };
    });
    await this.files.purge([before?.documentId]);
    return toInvestment(row);
  }

  async removeInvestment(me: Principal, id: string) {
    const row = await this.prisma.$transaction(async (tx) => {
      const row = await tx.investment.findFirst({ where: { id, ...me.inProjects } });
      if (!row) throw gone("investment");
      await tx.investment.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "finance", record: row.source, projectId: row.projectId, description: `Deleted investment ${row.number}` });
      return row;
    });
    await this.files.purge([row.documentId]);
  }

  async payments(me: Principal, query: PaymentQuery) {
    const where: Prisma.PaymentWhereInput = {
      AND: [
        { expense: { AND: [me.inProjects, { projectId: query.projectId }] } },
        { expenseId: query.expenseId, method: query.method, date: during(query) },
        searchIn(query.search, (has) => [{ number: has }, { reference: has }, { expense: { title: has } }, { expense: { number: has } }, { expense: { supplier: { company: has } } }]),
      ],
    };
    const { field, direction } = sortOf(query, ["date", "number", "amount"], "-date");
    const [rows, total] = await Promise.all([this.prisma.payment.findMany({ where, orderBy: [{ [field]: direction }, { number: "desc" }], ...slice(query) }), this.prisma.payment.count({ where })]);
    return new Page(rows.map(toPayment), total, query);
  }

  /** Records a full or partial payment against one bill. */
  addPayment(me: Principal, body: PaymentBody) {
    return this.prisma.$transaction(async (tx) => {
      const { bill, paid } = await this.expenses.lockBill(tx, me, body.expenseId, "bill");
      if (body.amount > bill.amount.sub(paid).toNumber()) throw conflict("The payment is more than the amount still due on this bill.");
      const row = await tx.payment.create({ data: { ...body, date: fromIso(body.date), number: await nextNumber(tx, "PAY") } });
      await this.activity.log(tx, me, { action: "paid", module: "finance", record: bill.title, projectId: bill.projectId, description: `Recorded payment ${row.number} against ${bill.number}` });
      return toPayment(row);
    });
  }

  async removePayment(me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.payment.findFirst({ where: { id, expense: me.inProjects }, include: { expense: true } });
      if (!row) throw gone("payment");
      await tx.payment.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "finance", record: row.expense.title, projectId: row.expense.projectId, description: `Deleted payment ${row.number}` });
    });
  }

  /** Position of each visible project, with totals. */
  async summary(me: Principal) {
    const rows = await this.prisma.$queryRaw<Record<string, number | string>[]>`
      SELECT "projectId", "budget"::float8, "landInvested"::float8, "constructionInvested"::float8, ("landInvested" + "constructionInvested")::float8 AS "invested", "spent"::float8, "paid"::float8, "outstanding"::float8,
             ("landInvested" + "constructionInvested" - "paid")::float8 AS "available", ("budget" - "spent")::float8 AS "remaining"
      FROM "ProjectFigures" WHERE ${me.allProjects} OR "projectId" = ANY(${[...me.projectIds]}) ORDER BY "projectId"`;
    const totals: Record<string, number> = {};
    for (const row of rows) for (const [key, value] of Object.entries(row)) if (typeof value === "number") totals[key] = Math.round(((totals[key] ?? 0) + value) * 100) / 100;
    return { projects: rows, totals };
  }

  /**
   * Cash book: investments in, payments out. The balance runs over the whole book of the
   * chosen project before the list is narrowed, so every row keeps its true balance.
   */
  async ledger(me: Principal, query: LedgerQuery) {
    const inScope = (column: Prisma.Sql) => sql`(${me.allProjects} OR ${column} = ANY(${[...me.projectIds]})) AND (${query.projectId ?? null}::text IS NULL OR ${column} = ${query.projectId ?? null})`;
    const book = sql`WITH entries AS (
        SELECT i."id", i."number", i."date", i."projectId", 'Investment' AS "type", CASE i."purpose" WHEN 'land' THEN 'Land capital' ELSE 'Construction capital' END AS "category", i."source" AS "description", NULL AS "payee", i."method", i."reference", 0::numeric AS "debit", i."amount" AS "credit"
        FROM "Investment" i WHERE ${inScope(sql`i."projectId"`)}
        UNION ALL
        SELECT p."id", p."number", p."date", e."projectId", 'Payment', coalesce(root."name", c."name"), e."title", coalesce(s."company", w."name", e."payeeName"), p."method", p."reference", p."amount", 0
        FROM "Payment" p JOIN "Expense" e ON e."id" = p."expenseId" JOIN "ExpenseCategory" c ON c."id" = e."categoryId" LEFT JOIN "ExpenseCategory" root ON root."id" = c."parentId"
        LEFT JOIN "Supplier" s ON s."id" = e."supplierId" LEFT JOIN "Employee" w ON w."id" = e."employeeId" WHERE ${inScope(sql`e."projectId"`)}
      ), book AS (SELECT *, row_number() OVER running AS "order", sum("credit" - "debit") OVER running AS "balance" FROM entries WINDOW running AS (ORDER BY "date", "credit" DESC, "number"))`;
    const period = [sql`true`];
    if (query.from) period.push(sql`"date" >= ${query.from}::date`);
    if (query.to) period.push(sql`"date" <= ${query.to}::date`);
    const narrowed = [...period];
    if (query.type) narrowed.push(sql`"type" = ${query.type}`);
    if (query.method) narrowed.push(sql`"method" = ${query.method}`);
    for (const word of query.search?.trim().split(/\s+/).filter(Boolean) ?? []) narrowed.push(sql`position(lower(${word}) in lower(concat_ws(' ', "number", "description", "payee", "category", "reference"))) > 0`);
    const { direction } = sortOf(query, ["date"], "-date");
    const { skip, take } = slice(query);
    const [rows, [count], [totals]] = await Promise.all([
      this.prisma.$queryRaw<LedgerRow[]>`${book} SELECT "id", "number", "date"::text, "projectId", "type", "category", "description", "payee", "debit"::float8, "credit"::float8, "balance"::float8, "reference" FROM book WHERE ${join(narrowed, " AND ")} ORDER BY "order" ${direction === "asc" ? sql`ASC` : sql`DESC`} LIMIT ${take} OFFSET ${skip}`,
      this.prisma.$queryRaw<{ total: number }[]>`${book} SELECT count(*)::int AS total FROM book WHERE ${join(narrowed, " AND ")}`,
      this.prisma.$queryRaw<{ opening: number; credit: number; debit: number }[]>`${book} SELECT coalesce(sum("credit" - "debit") FILTER (WHERE "date" < ${query.from ?? "0001-01-01"}::date), 0)::float8 AS opening, coalesce(sum("credit") FILTER (WHERE ${join(period, " AND ")}), 0)::float8 AS credit, coalesce(sum("debit") FILTER (WHERE ${join(period, " AND ")}), 0)::float8 AS debit FROM book`,
    ]);
    return Object.assign(new Page(rows, count.total, query), { summary: { ...totals, closing: totals.opening + totals.credit - totals.debit } });
  }
}

@ApiTags("Finance")
@Controller()
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Can("finance", "view")
  @Get("investments")
  investments(@Me() me: Principal, @Query() query: InvestmentQuery) {
    return this.finance.investments(me, query);
  }
  @Can("finance", "create")
  @Post("investments")
  createInvestment(@Me() me: Principal, @Body() body: InvestmentBody) {
    return this.finance.saveInvestment(me, body);
  }
  @Can("finance", "edit")
  @Put("investments/:id")
  updateInvestment(@Me() me: Principal, @Param("id") id: string, @Body() body: InvestmentBody) {
    return this.finance.saveInvestment(me, body, id);
  }
  @Can("finance", "delete")
  @HttpCode(204)
  @Delete("investments/:id")
  removeInvestment(@Me() me: Principal, @Param("id") id: string) {
    return this.finance.removeInvestment(me, id);
  }
  @Can("finance", "view")
  @Get("payments")
  payments(@Me() me: Principal, @Query() query: PaymentQuery) {
    return this.finance.payments(me, query);
  }
  @ApiOperation({ summary: "Record a full or partial payment against a bill" })
  @Can("finance", "create")
  @Post("payments")
  addPayment(@Me() me: Principal, @Body() body: PaymentBody) {
    return this.finance.addPayment(me, body);
  }
  @Can("finance", "delete")
  @HttpCode(204)
  @Delete("payments/:id")
  removePayment(@Me() me: Principal, @Param("id") id: string) {
    return this.finance.removePayment(me, id);
  }
  @ApiOperation({ summary: "Invested, spent, paid, owed and available, by project and in total" })
  @Can("finance", "view")
  @Get("finance/summary")
  summary(@Me() me: Principal) {
    return this.finance.summary(me);
  }
  @ApiOperation({ summary: "Cash book with a running balance" })
  @Can("finance", "view")
  @Get("finance/ledger")
  ledger(@Me() me: Principal, @Query() query: LedgerQuery) {
    return this.finance.ledger(me, query);
  }
}

@Module({ imports: [ExpensesModule], controllers: [FinanceController], providers: [FinanceService] })
export class FinanceModule {}
