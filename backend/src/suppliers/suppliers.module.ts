import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ActivityService } from "../activity/activity.service.js";
import { conflict, gone } from "../common/app-error.js";
import { Can, ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { toSupplier } from "../common/serialize.js";
import { OptionalEmail, OptionalId, OptionalText, Phone, Text } from "../common/validation.js";
import { PrismaService } from "../prisma/prisma.service.js";

export class SupplierBody {
  @Text() company: string;
  @Text() name: string;
  @Phone() phone: string;
  @OptionalEmail() email: string;
  @Text(500) address: string;
  @Text() businessType: string;
  @OptionalText() contactPerson: string;
  @OptionalText(5000) notes: string;
}
export class SupplierQuery extends ListQuery {
  @OptionalId() businessType?: string;
}

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async list(query: SupplierQuery) {
    const where = { AND: [{ businessType: query.businessType }, searchIn(query.search, (has) => [{ company: has }, { name: has }, { contactPerson: has }, { phone: has }, { businessType: has }, { address: has }])] };
    const { field, direction } = sortOf(query, ["company", "name", "businessType"], "company");
    const [rows, total] = await Promise.all([this.prisma.supplier.findMany({ where, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.supplier.count({ where })]);
    return new Page(rows.map(toSupplier), total, query);
  }

  /** The supplier with what the visible projects have bought, paid and still owe. */
  async find(me: Principal, id: string) {
    const row = await this.prisma.supplier.findUnique({ where: { id } });
    if (!row) throw gone("supplier");
    const [totals] = await this.prisma.$queryRaw<{ bills: number; amount: number; paid: number; due: number }[]>`
      SELECT count(*)::int AS "bills", coalesce(sum(b."amount"), 0)::float8 AS "amount", coalesce(sum(b."paid"), 0)::float8 AS "paid", coalesce(sum(b."due"), 0)::float8 AS "due"
      FROM "BillBalance" b JOIN "Expense" e ON e."id" = b."expenseId" WHERE e."supplierId" = ${id} AND (${me.allProjects} OR e."projectId" = ANY(${[...me.projectIds]}))`;
    return { ...toSupplier(row), totals };
  }

  save(me: Principal, body: SupplierBody, id?: string) {
    return this.prisma.$transaction(async (tx) => {
      if (id && !(await tx.supplier.count({ where: { id } }))) throw gone("supplier");
      const row = id ? await tx.supplier.update({ where: { id }, data: body }) : await tx.supplier.create({ data: body });
      await this.activity.log(tx, me, { action: id ? "updated" : "created", module: "suppliers", record: row.company, description: id ? "Edited supplier details" : "Added a supplier" });
      return toSupplier(row);
    });
  }

  async remove(me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.supplier.findUnique({ where: { id }, include: { _count: { select: { expenses: true } } } });
      if (!row) throw gone("supplier");
      if (row._count.expenses) throw conflict("{0} has bills on record, so it cannot be deleted.", row.company);
      await tx.supplier.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "suppliers", record: row.company, description: "Deleted a supplier" });
    });
  }
}

@ApiTags("Suppliers")
@Controller("suppliers")
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Can("suppliers", "view")
  @Get()
  list(@Query() query: SupplierQuery) {
    return this.suppliers.list(query);
  }
  @ApiOperation({ summary: "A supplier with purchase totals" })
  @Can("suppliers", "view")
  @Get(":id")
  find(@Me() me: Principal, @Param("id") id: string) {
    return this.suppliers.find(me, id);
  }
  @Can("suppliers", "create")
  @Post()
  create(@Me() me: Principal, @Body() body: SupplierBody) {
    return this.suppliers.save(me, body);
  }
  @Can("suppliers", "edit")
  @Put(":id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: SupplierBody) {
    return this.suppliers.save(me, body, id);
  }
  @Can("suppliers", "delete")
  @HttpCode(204)
  @Delete(":id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.suppliers.remove(me, id);
  }
}

@Module({ controllers: [SuppliersController], providers: [SuppliersService], exports: [SuppliersService] })
export class SuppliersModule {}
