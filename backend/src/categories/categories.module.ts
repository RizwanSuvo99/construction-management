import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Matches } from "class-validator";
import { ActivityService } from "../activity/activity.service.js";
import { conflict, gone } from "../common/app-error.js";
import { Can, ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { toCategory } from "../common/serialize.js";
import { Bool, OptionalId, OptionalText, QueryBool, Text } from "../common/validation.js";
import { WAGE_CATEGORY_IDS } from "../common/words.js";
import { lock, PrismaService } from "../prisma/prisma.service.js";

export class CategoryBody {
  @Text(100) name: string;
  @OptionalText(500) description: string;
  @Text(40) icon: string;
  @Matches(/^#[0-9a-fA-F]{6}$/) color: string;
  @OptionalId() parentId?: string;
  @Bool() active: boolean;
}
export class ActiveBody {
  @Bool() active: boolean;
}
export class CategoryQuery extends ListQuery {
  @OptionalId() parentId?: string;
  @QueryBool() active?: boolean;
}

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async list(query: CategoryQuery) {
    const where = { parentId: query.parentId, active: query.active, ...searchIn(query.search, (has) => [{ name: has }, { description: has }]) };
    const { field, direction } = sortOf(query, ["name"], "name");
    const [rows, total] = await Promise.all([this.prisma.expenseCategory.findMany({ where, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.expenseCategory.count({ where })]);
    return new Page(rows.map(toCategory), total, query);
  }

  async save(me: Principal, body: CategoryBody, id?: string) {
    return this.prisma.$transaction(async (tx) => {
      await lock(tx, "categories");
      if (id && !(await tx.expenseCategory.count({ where: { id } }))) throw gone("category");
      if (await tx.expenseCategory.count({ where: { id: id && { not: id }, parentId: body.parentId ?? null, name: { equals: body.name, mode: "insensitive" } } })) throw conflict("A category named {0} already exists.", body.name);
      if (body.parentId) {
        const parent = await tx.expenseCategory.findUnique({ where: { id: body.parentId } });
        if (!parent) throw gone("category");
        if (parent.parentId || parent.id === id) throw conflict("Choose a main category as the parent.");
        if (id && (await tx.expenseCategory.count({ where: { parentId: id } }))) throw conflict("This category has subcategories, so it cannot become one itself.");
      }
      const data = { ...body, parentId: body.parentId ?? null };
      const row = id ? await tx.expenseCategory.update({ where: { id }, data }) : await tx.expenseCategory.create({ data });
      await this.activity.log(tx, me, { action: id ? "updated" : "created", module: "expenses", record: row.name, description: id ? "Edited an expense category" : "Created an expense category" });
      return toCategory(row);
    });
  }

  async setActive(me: Principal, id: string, active: boolean) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.expenseCategory.update({ where: { id }, data: { active } });
      await this.activity.log(tx, me, { action: "updated", module: "expenses", record: row.name, description: active ? "Enabled the category" : "Disabled the category" });
      return toCategory(row);
    });
  }

  async remove(me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await lock(tx, "categories");
      const row = await tx.expenseCategory.findUnique({ where: { id }, include: { _count: { select: { expenses: true, children: true, materials: true } } } });
      if (!row) throw gone("category");
      if (row._count.expenses) throw conflict("{0} has bills booked under it. Disable it instead.", row.name);
      if (row._count.children) throw conflict("Delete the subcategories of {0} first.", row.name);
      if (row._count.materials) throw conflict("{0} is used by the material catalog.", row.name);
      const others = WAGE_CATEGORY_IDS.filter((item) => item !== id);
      if (others.length < WAGE_CATEGORY_IDS.length && !(await tx.expenseCategory.count({ where: { id: { in: others } } }))) throw conflict("Wages are booked under {0}, so it cannot be deleted.", row.name);
      await tx.expenseCategory.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "expenses", record: row.name, description: "Deleted an expense category" });
    });
  }
}

@ApiTags("Expense categories")
@Controller("categories")
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Can("expenses", "view")
  @Get()
  list(@Query() query: CategoryQuery) {
    return this.categories.list(query);
  }
  @Can("expenses", "create")
  @Post()
  create(@Me() me: Principal, @Body() body: CategoryBody) {
    return this.categories.save(me, body);
  }
  @Can("expenses", "edit")
  @Put(":id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: CategoryBody) {
    return this.categories.save(me, body, id);
  }
  @Can("expenses", "edit")
  @Patch(":id/active")
  setActive(@Me() me: Principal, @Param("id") id: string, @Body() body: ActiveBody) {
    return this.categories.setActive(me, id, body.active);
  }
  @Can("expenses", "delete")
  @HttpCode(204)
  @Delete(":id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.categories.remove(me, id);
  }
}

@Module({ controllers: [CategoriesController], providers: [CategoriesService] })
export class CategoriesModule {}
