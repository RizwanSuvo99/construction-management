import { Controller, Get, Injectable, Module, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Clock } from "../common/dates.js";
import { Can, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { OptionalDay, OptionalId } from "../common/validation.js";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

export class DashboardQuery {
  @OptionalId() projectId?: string;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}

const { sql } = Prisma;

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  /** Every figure on the dashboard, added up by the database. Names are looked up by id in the web app. */
  async find(me: Principal, query: DashboardQuery) {
    const project = query.projectId ?? null;
    const scope = (column: Prisma.Sql) => sql`(${me.allProjects} OR ${column} = ANY(${[...me.projectIds]})) AND (${project}::text IS NULL OR ${column} = ${project})`;
    const during = (column: Prisma.Sql) => sql`(${query.from ?? null}::date IS NULL OR ${column} >= ${query.from ?? null}::date) AND (${query.to ?? null}::date IS NULL OR ${column} <= ${query.to ?? null}::date)`;
    const [statuses, [period], [position], byMonth, byProject, byCategory, recent] = await Promise.all([
      this.prisma.$queryRaw<{ status: string; count: number }[]>`SELECT "status", count(*)::int AS "count" FROM "Project" p WHERE NOT "archived" AND ${scope(sql`p."id"`)} GROUP BY "status"`,
      this.prisma.$queryRaw<object[]>`SELECT
          (SELECT coalesce(sum("amount") FILTER (WHERE "purpose" = 'land'), 0)::float8 FROM "Investment" i WHERE ${scope(sql`i."projectId"`)} AND ${during(sql`i."date"`)}) AS "landInvested",
          (SELECT coalesce(sum("amount") FILTER (WHERE "purpose" = 'construction'), 0)::float8 FROM "Investment" i WHERE ${scope(sql`i."projectId"`)} AND ${during(sql`i."date"`)}) AS "constructionInvested",
          (SELECT coalesce(sum("amount"), 0)::float8 FROM "Expense" e WHERE ${scope(sql`e."projectId"`)} AND ${during(sql`e."date"`)}) AS "spent",
          (SELECT count(*)::int FROM "Expense" e WHERE ${scope(sql`e."projectId"`)} AND ${during(sql`e."date"`)}) AS "bills"`,
      this.prisma.$queryRaw<object[]>`SELECT coalesce(sum(f."budget"), 0)::float8 AS "budget", coalesce(sum(f."budget" - f."spent"), 0)::float8 AS "remaining", coalesce(sum(f."outstanding"), 0)::float8 AS "outstanding",
          coalesce(sum(f."landInvested" + f."constructionInvested" - f."paid"), 0)::float8 AS "available",
          (SELECT coalesce(sum(b."due"), 0)::float8 FROM "BillBalance" b JOIN "Expense" e ON e."id" = b."expenseId" WHERE ${scope(sql`e."projectId"`)} AND e."dueDate" < ${this.clock.today()}::date) AS "overdue"
        FROM "ProjectFigures" f WHERE ${scope(sql`f."projectId"`)}`,
      this.months(sql`${scope(sql`x."projectId"`)} AND ${during(sql`x."date"`)}`),
      this.prisma.$queryRaw<object[]>`SELECT x."projectId", sum(x."in")::float8 AS "invested", sum(x."out")::float8 AS "spent" FROM (
          SELECT "projectId", "date", "amount" AS "in", 0 AS "out" FROM "Investment" UNION ALL SELECT "projectId", "date", 0, "amount" FROM "Expense"
        ) x WHERE ${scope(sql`x."projectId"`)} AND ${during(sql`x."date"`)} GROUP BY x."projectId" ORDER BY "invested" DESC, "spent" DESC`,
      this.prisma.$queryRaw<object[]>`SELECT coalesce(c."parentId", c."id") AS "categoryId", count(*)::int AS "bills", sum(e."amount")::float8 AS "amount" FROM "Expense" e JOIN "ExpenseCategory" c ON c."id" = e."categoryId"
        WHERE ${scope(sql`e."projectId"`)} AND ${during(sql`e."date"`)} GROUP BY 1 ORDER BY "amount" DESC`,
      this.prisma.$queryRaw<object[]>`SELECT * FROM (
          SELECT i."id", i."number", i."date"::text, i."projectId", 'Investment' AS "type", i."source" AS "title", NULL AS "payee", i."amount"::float8 AS "credit", 0::float8 AS "debit" FROM "Investment" i WHERE ${scope(sql`i."projectId"`)}
          UNION ALL
          SELECT p."id", p."number", p."date"::text, e."projectId", 'Payment', e."title", coalesce(s."company", w."name", e."payeeName"), 0, p."amount"::float8 FROM "Payment" p JOIN "Expense" e ON e."id" = p."expenseId"
          LEFT JOIN "Supplier" s ON s."id" = e."supplierId" LEFT JOIN "Employee" w ON w."id" = e."employeeId" WHERE ${scope(sql`e."projectId"`)}
        ) x ORDER BY "date" DESC, "credit" ASC, "number" DESC LIMIT 8`,
    ]);
    const projects = Object.fromEntries(["planning", "active", "on-hold", "completed"].map((status) => [status, statuses.find((row) => row.status === status)?.count ?? 0]));
    return { projects, period, position, byMonth, byProject, byCategory, recent };
  }

  /** Months without movement are kept, so a chart's time axis stays honest. */
  private months(condition: Prisma.Sql) {
    return this.prisma.$queryRaw<object[]>`WITH x AS (
        SELECT * FROM (
          SELECT "projectId", "date", "amount" AS "invested", 0 AS "spent", 0 AS "paid" FROM "Investment"
          UNION ALL SELECT "projectId", "date", 0, "amount", 0 FROM "Expense"
          UNION ALL SELECT e."projectId", p."date", 0, 0, p."amount" FROM "Payment" p JOIN "Expense" e ON e."id" = p."expenseId"
        ) x WHERE ${condition}
      )
      SELECT to_char(m, 'YYYY-MM') AS "month", coalesce(sum(x."invested"), 0)::float8 AS "invested", coalesce(sum(x."spent"), 0)::float8 AS "spent", coalesce(sum(x."paid"), 0)::float8 AS "paid"
      FROM (SELECT generate_series(date_trunc('month', min("date")::timestamp), date_trunc('month', max("date")::timestamp), interval '1 month') AS m FROM x) months
      LEFT JOIN x ON date_trunc('month', x."date"::timestamp) = m GROUP BY m ORDER BY m`;
  }
}

@ApiTags("Dashboard")
@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @ApiOperation({ summary: "Dashboard figures. The period applies to money in and bills; the position is as of today." })
  @Can("dashboard", "view")
  @Get()
  find(@Me() me: Principal, @Query() query: DashboardQuery) {
    return this.dashboard.find(me, query);
  }
}

@Module({ controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
