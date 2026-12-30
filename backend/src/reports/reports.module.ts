import { Controller, Get, Injectable, Module, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiParam, ApiTags } from "@nestjs/swagger";
import { gone } from "../common/app-error.js";
import { Clock } from "../common/dates.js";
import { Can, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { OptionalDay, OptionalId } from "../common/validation.js";
import { STAGES } from "../common/words.js";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

/** The filters on the report screens. Each report uses the ones that make sense for it. */
export class ReportQuery {
  @OptionalId() projectId?: string;
  @OptionalId() division?: string;
  @OptionalId() district?: string;
  @OptionalId() categoryId?: string;
  @OptionalId() supplierId?: string;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}

const { sql, join } = Prisma;
type Row = Record<string, unknown>;

export const REPORTS = ["project-expenses", "category-expenses", "location-investment", "supplier-purchases", "monthly-expenses", "yearly-financials", "budget-vs-actual", "outstanding-payments", "material-purchases", "project-progress"] as const;
type Slug = (typeof REPORTS)[number];

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  run(me: Principal, slug: string, query: ReportQuery) {
    if (!REPORTS.includes(slug as Slug)) throw gone("report");
    const projects = [sql`(${me.allProjects} OR p."id" = ANY(${[...me.projectIds]}))`];
    if (query.projectId) projects.push(sql`p."id" = ${query.projectId}`);
    if (query.division) projects.push(sql`p."division" = ${query.division}`);
    if (query.district) projects.push(sql`p."district" = ${query.district}`);
    const inPeriod = (column: Prisma.Sql) => [...(query.from ? [sql`${column} >= ${query.from}::date`] : []), ...(query.to ? [sql`${column} <= ${query.to}::date`] : [])];
    const billFilter: Prisma.Sql[] = [];
    if (query.categoryId) billFilter.push(sql`(e."categoryId" = ${query.categoryId} OR c."parentId" = ${query.categoryId})`);
    if (query.supplierId) billFilter.push(sql`e."supplierId" = ${query.supplierId}`);
    const all = (...conditions: Prisma.Sql[]) => join(conditions, " AND ");
    const bills = sql`"Expense" e JOIN "BillBalance" b ON b."expenseId" = e."id" JOIN "Project" p ON p."id" = e."projectId" JOIN "ExpenseCategory" c ON c."id" = e."categoryId"`;
    const billsWhere = all(...projects, ...billFilter, ...inPeriod(sql`e."date"`));
    const money = sql`sum(b."paid")::float8 AS "paid", sum(b."due")::float8 AS "due"`;
    const rows = (query: Prisma.Sql) => this.prisma.$queryRaw<Row[]>(query);
    const flows = (unit: Prisma.Sql) => sql`SELECT to_char(x."date", ${unit}) AS "period", sum(x."in")::float8 AS "invested", sum(x."out")::float8 AS "spent", sum(x."paid")::float8 AS "paid" FROM (
        SELECT i."date", i."amount" AS "in", 0 AS "out", 0 AS "paid" FROM "Investment" i JOIN "Project" p ON p."id" = i."projectId" WHERE ${all(...projects, ...inPeriod(sql`i."date"`))}
        UNION ALL SELECT e."date", 0, e."amount", 0 FROM ${bills} WHERE ${billsWhere}
        UNION ALL SELECT y."date", 0, 0, y."amount" FROM "Payment" y JOIN "Expense" e ON e."id" = y."expenseId" JOIN "Project" p ON p."id" = e."projectId" WHERE ${all(...projects, ...inPeriod(sql`y."date"`))}
      ) x GROUP BY 1 ORDER BY 1`;
    const today = sql`${this.clock.today()}::date`;
    const progress = sql`(SELECT sum(s."percent" * w."weight") / sum(w."weight") FROM "Stage" s JOIN (VALUES ${join(STAGES.map((stage) => sql`(${stage.name}, ${stage.weight}::numeric)`))}) w("name", "weight") ON w."name" = s."name" WHERE s."projectId" = p."id")::float8`;

    const reports: Record<Slug, () => Promise<Row[]>> = {
      "project-expenses": () => rows(sql`SELECT p."id" AS "projectId", p."name" AS "project", p."district", count(*)::int AS "bills", sum(e."amount")::float8 AS "spent", ${money} FROM ${bills} WHERE ${billsWhere} GROUP BY p."id" ORDER BY "spent" DESC`),
      "category-expenses": () => rows(sql`SELECT root."id" AS "categoryId", root."name" AS "category", count(*)::int AS "bills", sum(e."amount")::float8 AS "amount", ${money} FROM ${bills} JOIN "ExpenseCategory" root ON root."id" = coalesce(c."parentId", c."id") WHERE ${billsWhere} GROUP BY root."id" ORDER BY "amount" DESC`),
      "location-investment": () =>
        rows(sql`SELECT x.*, ("land" + "construction") AS "invested" FROM (
          SELECT p."district", min(p."division") AS "division", count(*)::int AS "projects",
            coalesce(sum((SELECT sum(i."amount") FROM "Investment" i WHERE ${all(sql`i."projectId" = p."id"`, sql`i."purpose" = 'land'`, ...inPeriod(sql`i."date"`))})), 0)::float8 AS "land",
            coalesce(sum((SELECT sum(i."amount") FROM "Investment" i WHERE ${all(sql`i."projectId" = p."id"`, sql`i."purpose" = 'construction'`, ...inPeriod(sql`i."date"`))})), 0)::float8 AS "construction",
            coalesce(sum((SELECT sum(e."amount") FROM "Expense" e WHERE ${all(sql`e."projectId" = p."id"`, ...inPeriod(sql`e."date"`))})), 0)::float8 AS "spent"
          FROM "Project" p WHERE ${all(...projects)} GROUP BY p."district") x ORDER BY "invested" DESC`),
      "supplier-purchases": () => rows(sql`SELECT s."id" AS "supplierId", s."company" AS "supplier", count(DISTINCT p."id")::int AS "projects", count(*)::int AS "bills", sum(e."amount")::float8 AS "amount", ${money} FROM ${bills} JOIN "Supplier" s ON s."id" = e."supplierId" WHERE ${billsWhere} GROUP BY s."id" ORDER BY "amount" DESC`),
      "monthly-expenses": () => rows(flows(sql`'YYYY-MM'`)),
      "yearly-financials": async () => {
        let closing = 0;
        let owed = 0;
        return (await rows(flows(sql`'YYYY'`))).map((row) => {
          closing += Number(row.invested) - Number(row.paid);
          owed += Number(row.spent) - Number(row.paid);
          return { ...row, closing, owed };
        });
      },
      "budget-vs-actual": () => rows(sql`SELECT p."id" AS "projectId", p."name" AS "project", f."budget"::float8, f."spent"::float8, (f."budget" - f."spent")::float8 AS "variance", (CASE WHEN f."budget" > 0 THEN f."spent" / f."budget" * 100 ELSE 0 END)::float8 AS "used", ${progress} AS "progress" FROM "Project" p JOIN "ProjectFigures" f ON f."projectId" = p."id" WHERE ${all(...projects)} ORDER BY "used" DESC`),
      "outstanding-payments": () => rows(sql`SELECT e."id" AS "expenseId", e."number", coalesce(s."company", w."name", e."payeeName") AS "payee", e."title", p."name" AS "project", e."amount"::float8, b."paid"::float8, b."due"::float8, e."dueDate"::text, coalesce(e."dueDate" < ${today}, false) AS "overdue", b."status" FROM ${bills} LEFT JOIN "Supplier" s ON s."id" = e."supplierId" LEFT JOIN "Employee" w ON w."id" = e."employeeId" WHERE ${billsWhere} AND b."due" > 0 ORDER BY e."dueDate" NULLS LAST, e."number"`),
      "material-purchases": () => rows(sql`SELECT m."id" AS "materialId", m."name" AS "material", m."unit", count(*)::int AS "bills", sum(e."quantity")::float8 AS "quantity", (sum(e."amount") / sum(e."quantity"))::float8 AS "average", min(e."unitPrice")::float8 AS "low", max(e."unitPrice")::float8 AS "high", sum(e."amount")::float8 AS "value" FROM ${bills} JOIN "Material" m ON m."id" = e."materialId" WHERE ${billsWhere} GROUP BY m."id" ORDER BY "value" DESC`),
      "project-progress": () =>
        rows(sql`SELECT p."id" AS "projectId", p."name" AS "project", p."status", ${progress} AS "progress", (SELECT s."name" FROM "Stage" s WHERE s."projectId" = p."id" AND s."percent" < 100 ORDER BY s."order" LIMIT 1) AS "stage",
          greatest(0, CASE WHEN p."expectedEndDate" > p."startDate" THEN (coalesce(p."actualEndDate", ${today}) - p."startDate") * 100.0 / (p."expectedEndDate" - p."startDate") ELSE 0 END)::float8 AS "timeUsed",
          (CASE WHEN f."budget" > 0 THEN f."spent" / f."budget" * 100 ELSE 0 END)::float8 AS "budgetUsed", p."expectedEndDate"::text, p."actualEndDate"::text FROM "Project" p JOIN "ProjectFigures" f ON f."projectId" = p."id" WHERE ${all(...projects)} ORDER BY "progress" DESC`),
    };
    return reports[slug as Slug]();
  }
}

@ApiTags("Reports")
@Controller("reports")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @ApiOperation({ summary: "The rows of one report, with its filters applied" })
  @ApiParam({ name: "slug", enum: REPORTS })
  @Can("reports", "view")
  @Get(":slug")
  run(@Me() me: Principal, @Param("slug") slug: string, @Query() query: ReportQuery) {
    return this.reports.run(me, slug, query);
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
