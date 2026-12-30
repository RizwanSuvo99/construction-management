import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { IsNumber, Max, Min, NotEquals } from "class-validator";
import { ActivityService } from "../activity/activity.service.js";
import { badRequest, conflict, gone } from "../common/app-error.js";
import { fromIso } from "../common/dates.js";
import { Can, ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { toMaterial, toMovement } from "../common/serialize.js";
import { Day, Id, OneOf, OptionalDay, OptionalId, OptionalOneOf, OptionalText, Quantity, QueryBool, Text } from "../common/validation.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { StockModule } from "./stock.module.js";
import { StockService } from "./stock.service.js";

export class MaterialBody {
  @Text() name: string;
  @Text(60) category: string;
  @Text(40) unit: string;
  @Id() expenseCategoryId: string;
  @Quantity(0) reorderLevel: number;
  @OptionalText(5000) notes: string;
}
export class MovementBody {
  @Id() materialId: string;
  @Id() projectId: string;
  @OneOf(["usage", "adjustment"]) type: string;
  /** Usage is a positive amount. An adjustment is signed: below 0 removes stock. */
  @IsNumber({ maxDecimalPlaces: 3 }) @NotEquals(0) @Min(-99_999_999_999) @Max(99_999_999_999) quantity: number;
  @Day() date: string;
  @OptionalText(1000) note: string;
}
export class MaterialQuery extends ListQuery {
  @OptionalId() category?: string;
}
export class MovementQuery extends ListQuery {
  @OptionalId() materialId?: string;
  @OptionalId() projectId?: string;
  @OptionalOneOf(["purchase", "usage", "adjustment"]) type?: string;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}
export class StockQuery {
  @OptionalId() projectId?: string;
  @QueryBool() low?: boolean;
}

@Injectable()
export class MaterialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly stock: StockService,
  ) {}

  async list(query: MaterialQuery) {
    const where = { category: query.category, ...searchIn(query.search, (has) => [{ name: has }, { category: has }]) };
    const { field, direction } = sortOf(query, ["name", "category", "reorderLevel"], "name");
    const [rows, total] = await Promise.all([this.prisma.material.findMany({ where, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.material.count({ where })]);
    return new Page(rows.map(toMaterial), total, query);
  }

  save(me: Principal, body: MaterialBody, id?: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = id ? await tx.material.findUnique({ where: { id } }) : null;
      if (id && !before) throw gone("material");
      if (!(await tx.expenseCategory.count({ where: { id: body.expenseCategoryId } }))) throw gone("category");
      // Stock is counted in this unit, so changing it would silently change what past quantities mean.
      if (before && before.unit !== body.unit && (await tx.stockMovement.count({ where: { materialId: id } }))) throw conflict("{0} has stock history in {1}, so its unit cannot be changed.", before.name, before.unit);
      const row = id ? await tx.material.update({ where: { id }, data: body }) : await tx.material.create({ data: body });
      await this.activity.log(tx, me, { action: id ? "updated" : "created", module: "materials", record: row.name, description: id ? "Edited a catalog material" : "Added a material to the catalog" });
      return toMaterial(row);
    });
  }

  async remove(me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.material.findUnique({ where: { id }, include: { _count: { select: { movements: true, expenses: true } } } });
      if (!row) throw gone("material");
      if (row._count.movements || row._count.expenses) throw conflict("{0} has stock history, so it cannot be deleted.", row.name);
      await tx.material.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "materials", record: row.name, description: "Removed a material from the catalog" });
    });
  }

  async movements(me: Principal, query: MovementQuery) {
    const where: Prisma.StockMovementWhereInput = {
      AND: [me.inProjects, { projectId: query.projectId }],
      materialId: query.materialId,
      type: query.type,
      date: query.from || query.to ? { gte: query.from && fromIso(query.from), lte: query.to && fromIso(query.to) } : undefined,
      ...searchIn(query.search, (has) => [{ note: has }, { material: { name: has } }, { project: { name: has } }]),
    };
    const { field, direction } = sortOf(query, ["date", "quantity", "type"], "-date");
    const [rows, total] = await Promise.all([this.prisma.stockMovement.findMany({ where, orderBy: [{ [field]: direction }, { id: "desc" }], ...slice(query) }), this.prisma.stockMovement.count({ where })]);
    return new Page(rows.map(toMovement), total, query);
  }

  /** One line for each material a project has ever stocked. */
  levels(me: Principal, query: StockQuery) {
    return this.prisma.$queryRaw<unknown[]>`
      SELECT * FROM (
        SELECT m."id" AS "materialId", m."name", m."unit", p."id" AS "projectId",
               coalesce(sum(s."quantity") FILTER (WHERE s."type" = 'purchase'), 0)::float8 AS "purchased",
               coalesce(-sum(s."quantity") FILTER (WHERE s."type" = 'usage'), 0)::float8 AS "used",
               coalesce(sum(s."quantity") FILTER (WHERE s."type" = 'adjustment'), 0)::float8 AS "adjusted",
               sum(s."quantity")::float8 AS "remaining",
               coalesce(sum(s."quantity" * s."unitPrice") FILTER (WHERE s."type" = 'purchase'), 0)::float8 AS "purchaseValue",
               (sum(s."quantity") <= m."reorderLevel" AND p."status" <> 'completed') AS "low"
        FROM "StockMovement" s JOIN "Material" m ON m."id" = s."materialId" JOIN "Project" p ON p."id" = s."projectId"
        WHERE (${me.allProjects} OR p."id" = ANY(${[...me.projectIds]})) AND (${query.projectId ?? null}::text IS NULL OR p."id" = ${query.projectId ?? null})
        GROUP BY m."id", p."id"
      ) line WHERE ${query.low ?? null}::boolean IS NULL OR "low" = ${query.low ?? null} ORDER BY "name", "projectId"`;
  }

  move(me: Principal, body: MovementBody) {
    me.assertProject(body.projectId);
    return this.prisma.$transaction(async (tx) => {
      const material = await tx.material.findUnique({ where: { id: body.materialId } });
      if (!material) throw gone("material");
      if (!(await tx.project.count({ where: { id: body.projectId } }))) throw gone("project");
      const usage = body.type === "usage";
      if (usage && body.quantity < 0) throw badRequest("Enter the amount used as a number above 0");
      const quantity = usage ? -body.quantity : body.quantity;
      await this.stock.hold(tx, body.projectId, body.materialId);
      const onHand = await this.stock.onHand(tx, body.projectId, body.materialId);
      if (this.stock.isShort(onHand + quantity)) throw conflict("Only {0} {1} of {2} is in stock at this project.", onHand, material.unit.toLowerCase(), material.name);
      const row = await tx.stockMovement.create({ data: { ...body, quantity, date: fromIso(body.date) } });
      const unit = material.unit.toLowerCase();
      await this.activity.log(tx, me, { action: "recorded", module: "materials", record: material.name, projectId: body.projectId, description: usage ? `Recorded use of ${body.quantity} ${unit}` : `Adjusted stock by ${quantity} ${unit}` });
      return toMovement(row);
    });
  }

  async removeMovement(me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      const found = await tx.stockMovement.findFirst({ where: { id, ...me.inProjects }, include: { material: true } });
      if (!found) throw gone("stock movement");
      if (found.expenseId) throw conflict("This purchase belongs to a bill. Edit or delete the bill instead.");
      await this.stock.hold(tx, found.projectId, found.materialId);
      const quantity = Number(found.quantity);
      if (quantity > 0 && this.stock.isShort((await this.stock.onHand(tx, found.projectId, found.materialId)) - quantity)) throw conflict("Later usage depends on this stock, so it cannot be removed.");
      await tx.stockMovement.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "materials", record: found.material.name, projectId: found.projectId, description: `Deleted a stock ${found.type}` });
    });
  }
}

@ApiTags("Materials and stock")
@Controller()
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Can("materials", "view")
  @Get("materials")
  list(@Query() query: MaterialQuery) {
    return this.materials.list(query);
  }
  @Can("materials", "create")
  @Post("materials")
  create(@Me() me: Principal, @Body() body: MaterialBody) {
    return this.materials.save(me, body);
  }
  @Can("materials", "edit")
  @Put("materials/:id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: MaterialBody) {
    return this.materials.save(me, body, id);
  }
  @Can("materials", "delete")
  @HttpCode(204)
  @Delete("materials/:id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.materials.remove(me, id);
  }
  @ApiOperation({ summary: "Stock left of each material at each project" })
  @Can("materials", "view")
  @Get("stock")
  levels(@Me() me: Principal, @Query() query: StockQuery) {
    return this.materials.levels(me, query);
  }
  @Can("materials", "view")
  @Get("stock/movements")
  movements(@Me() me: Principal, @Query() query: MovementQuery) {
    return this.materials.movements(me, query);
  }
  @ApiOperation({ summary: "Record use on site or a stock correction" })
  @Can("materials", "create")
  @Post("stock/movements")
  move(@Me() me: Principal, @Body() body: MovementBody) {
    return this.materials.move(me, body);
  }
  @Can("materials", "delete")
  @HttpCode(204)
  @Delete("stock/movements/:id")
  removeMovement(@Me() me: Principal, @Param("id") id: string) {
    return this.materials.removeMovement(me, id);
  }
}

@Module({ imports: [StockModule], controllers: [MaterialsController], providers: [MaterialsService] })
export class MaterialsModule {}
