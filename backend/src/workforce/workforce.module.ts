import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, ValidateNested } from "class-validator";
import { ActivityService } from "../activity/activity.service.js";
import { badRequest, conflict, gone } from "../common/app-error.js";
import { fromIso } from "../common/dates.js";
import { Can, ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { EMPLOYEE, toAttendance, toEmployee } from "../common/serialize.js";
import { Day, Id, Money, OneOf, OptionalDay, OptionalId, OptionalOneOf, OptionalText, Phone, Quantity, Text } from "../common/validation.js";
import { ATTENDANCE_STATUSES, DESIGNATIONS, EMPLOYMENT_STATUSES, PAYMENT_METHODS, WAGE_CATEGORY_IDS, WAGE_TYPES } from "../common/words.js";
import { ExpensesModule } from "../expenses/expenses.module.js";
import { ExpensesService } from "../expenses/expenses.service.js";
import { FilesService } from "../files/files.service.js";
import { Prisma } from "../generated/prisma/client.js";
import { nextNumber, PrismaService } from "../prisma/prisma.service.js";

export class EmployeeBody {
  @Text() name: string;
  @Phone() phone: string;
  @Text(500) address: string;
  @OneOf(DESIGNATIONS) designation: string;
  @OptionalId() projectId?: string;
  @Day() joiningDate: string;
  @OneOf(WAGE_TYPES) wageType: string;
  @Money(0.01) wage: number;
  @OneOf(EMPLOYMENT_STATUSES) status: string;
  @OptionalId() photoId?: string;
}
export class WageBody {
  @Id() projectId: string;
  /** Days for daily workers, months for salaried staff. */
  @Quantity() units: number;
  @Money(0.01) rate: number;
  @Money() paidAmount: number;
  @OneOf(PAYMENT_METHODS) method: string;
  @Day() date: string;
  @OptionalText(5000) notes: string;
}
export class AttendanceEntry {
  @Id() employeeId: string;
  @Id() projectId: string;
  @OneOf(ATTENDANCE_STATUSES) status: string;
}
export class AttendanceBody {
  @Day() date: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(1000) @ValidateNested({ each: true }) @Type(() => AttendanceEntry) entries: AttendanceEntry[];
}
export class EmployeeQuery extends ListQuery {
  @OptionalId() projectId?: string;
  @OptionalOneOf(DESIGNATIONS) designation?: string;
  @OptionalOneOf(EMPLOYMENT_STATUSES) status?: string;
  @OptionalOneOf(WAGE_TYPES) wageType?: string;
}
export class AttendanceQuery extends ListQuery {
  @OptionalId() projectId?: string;
  @OptionalId() employeeId?: string;
  @OptionalOneOf(ATTENDANCE_STATUSES) status?: string;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}

/** People without a project are visible to everyone who may see the workforce. */
export const visiblePeople = (me: Principal): Prisma.EmployeeWhereInput => (me.allProjects ? {} : { OR: [{ projectId: null }, me.inProjects] });

@Injectable()
export class WorkforceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
    private readonly expenses: ExpensesService,
  ) {}

  async list(me: Principal, query: EmployeeQuery) {
    const where: Prisma.EmployeeWhereInput = { AND: [visiblePeople(me), { projectId: query.projectId, designation: query.designation, status: query.status, wageType: query.wageType }, searchIn(query.search, (has) => [{ name: has }, { code: has }, { phone: has }, { designation: has }])] };
    const { field, direction } = sortOf(query, ["name", "code", "designation", "joiningDate", "wage"], "code");
    const [rows, total] = await Promise.all([this.prisma.employee.findMany({ where, include: EMPLOYEE, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.employee.count({ where })]);
    return new Page(rows.map(toEmployee), total, query);
  }

  async find(me: Principal, id: string) {
    const row = await this.prisma.employee.findFirst({ where: { AND: [{ id }, visiblePeople(me)] }, include: EMPLOYEE });
    if (!row) throw gone("employee");
    return toEmployee(row);
  }

  async save(me: Principal, body: EmployeeBody, id?: string) {
    if (body.projectId) me.assertProject(body.projectId);
    const { row, before } = await this.prisma.$transaction(async (tx) => {
      const before = id ? await tx.employee.findFirst({ where: { AND: [{ id }, visiblePeople(me)] } }) : null;
      if (id && !before) throw gone("employee");
      if (body.projectId && !(await tx.project.count({ where: { id: body.projectId } }))) throw gone("project");
      await this.files.check(tx, me, [body.photoId], { employee: { id: id ?? "" } });
      const data = { ...body, projectId: body.projectId ?? null, photoId: body.photoId ?? null, joiningDate: fromIso(body.joiningDate) };
      const row = id ? await tx.employee.update({ where: { id }, data, include: EMPLOYEE }) : await tx.employee.create({ data: { ...data, code: await nextNumber(tx, "NL") }, include: EMPLOYEE });
      await this.activity.log(tx, me, { action: id ? "updated" : "created", module: "workforce", record: row.name, projectId: row.projectId, description: id ? "Edited employee details" : `Added an employee as ${row.designation}` });
      return { row, before };
    });
    await this.files.purge([before?.photoId]);
    return toEmployee(row);
  }

  async remove(me: Principal, id: string) {
    const photoId = await this.prisma.$transaction(async (tx) => {
      const row = await tx.employee.findFirst({ where: { AND: [{ id }, visiblePeople(me)] }, include: { _count: { select: { expenses: true } } } });
      if (!row) throw gone("employee");
      if (row._count.expenses) throw conflict("{0} has wage records. Set the status to inactive instead.", row.name);
      await tx.employee.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "workforce", record: row.name, description: "Deleted an employee" });
      return row.photoId;
    });
    await this.files.purge([photoId]);
  }

  /** Wages are ordinary bills under Labor, so they reach every total exactly once. */
  recordWage(me: Principal, id: string, body: WageBody) {
    me.assertCan("expenses", "create");
    return this.prisma.$transaction(async (tx) => {
      const person = await tx.employee.findFirst({ where: { AND: [{ id }, visiblePeople(me)] } });
      if (!person) throw gone("employee");
      const found = await tx.expenseCategory.findMany({ where: { id: { in: WAGE_CATEGORY_IDS } }, select: { id: true } });
      const categoryId = WAGE_CATEGORY_IDS.find((item) => found.some((category) => category.id === item));
      if (!categoryId) throw conflict("Create a Labor expense category before recording wages.");
      const monthly = person.wageType === "monthly";
      return this.expenses.createIn(
        tx,
        me,
        {
          projectId: body.projectId,
          categoryId,
          title: `${monthly ? "Salary" : "Wages"}, ${person.name}`,
          description: "",
          payeeType: "laborer",
          employeeId: person.id,
          itemName: "",
          quantity: body.units,
          unit: monthly ? "Month" : "Day",
          unitPrice: body.rate,
          date: body.date,
          voucherNumber: "",
          imageIds: [],
          notes: body.notes,
        },
        { amount: body.paidAmount, method: body.method, reference: "" },
      );
    });
  }

  async attendance(me: Principal, query: AttendanceQuery) {
    const where: Prisma.AttendanceWhereInput = {
      AND: [me.inProjects, { projectId: query.projectId }],
      employeeId: query.employeeId,
      status: query.status,
      date: query.from || query.to ? { gte: query.from && fromIso(query.from), lte: query.to && fromIso(query.to) } : undefined,
      ...searchIn(query.search, (has) => [{ employee: { name: has } }, { employee: { code: has } }]),
    };
    const { field, direction } = sortOf(query, ["date", "status"], "-date");
    const [rows, total] = await Promise.all([this.prisma.attendance.findMany({ where, orderBy: [{ [field]: direction }, { employeeId: "asc" }], ...slice(query) }), this.prisma.attendance.count({ where })]);
    return new Page(rows.map(toAttendance), total, query);
  }

  /** Marks one or many people. Marking the same person again on that day replaces the mark. */
  async mark(me: Principal, { date, entries }: AttendanceBody) {
    const ids = entries.map((entry) => entry.employeeId);
    if (new Set(ids).size !== ids.length) throw badRequest("The same person is listed twice.");
    for (const projectId of new Set(entries.map((entry) => entry.projectId))) me.assertProject(projectId);
    await this.prisma.$transaction(async (tx) => {
      if ((await tx.employee.count({ where: { AND: [{ id: { in: ids } }, visiblePeople(me)] } })) !== ids.length) throw gone("employee");
      const day = fromIso(date);
      // A person's mark for that day may have been made at a project this user cannot see.
      if (!me.allProjects && (await tx.attendance.count({ where: { employeeId: { in: ids }, date: day, projectId: { notIn: [...me.projectIds] } } }))) throw conflict("Someone in this list is already marked at another project for that day.");
      const rows = entries.map((entry) => Prisma.sql`(${crypto.randomUUID()}, ${entry.employeeId}, ${entry.projectId}, ${date}::date, ${entry.status}, now())`);
      await tx.$executeRaw`INSERT INTO "Attendance" ("id", "employeeId", "projectId", "date", "status", "updatedAt") VALUES ${Prisma.join(rows)}
        ON CONFLICT ("employeeId", "date") DO UPDATE SET "projectId" = excluded."projectId", "status" = excluded."status", "updatedAt" = now()`;
      await this.activity.log(tx, me, { action: "recorded", module: "workforce", record: "Attendance", projectId: entries.length === 1 ? entries[0].projectId : undefined, description: `Marked attendance for ${entries.length} ${entries.length === 1 ? "person" : "people"}` });
    });
  }
}

@ApiTags("Workforce")
@Controller()
export class WorkforceController {
  constructor(private readonly workforce: WorkforceService) {}

  @Can("workforce", "view")
  @Get("employees")
  list(@Me() me: Principal, @Query() query: EmployeeQuery) {
    return this.workforce.list(me, query);
  }
  @Can("workforce", "view")
  @Get("employees/:id")
  find(@Me() me: Principal, @Param("id") id: string) {
    return this.workforce.find(me, id);
  }
  @Can("workforce", "create")
  @Post("employees")
  create(@Me() me: Principal, @Body() body: EmployeeBody) {
    return this.workforce.save(me, body);
  }
  @Can("workforce", "edit")
  @Put("employees/:id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: EmployeeBody) {
    return this.workforce.save(me, body, id);
  }
  @Can("workforce", "delete")
  @HttpCode(204)
  @Delete("employees/:id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.workforce.remove(me, id);
  }
  @ApiOperation({ summary: "Record wages or salary as a bill. Also needs permission to add expenses." })
  @Can("workforce", "create")
  @Post("employees/:id/wages")
  recordWage(@Me() me: Principal, @Param("id") id: string, @Body() body: WageBody) {
    return this.workforce.recordWage(me, id, body);
  }
  @Can("workforce", "view")
  @Get("attendance")
  attendance(@Me() me: Principal, @Query() query: AttendanceQuery) {
    return this.workforce.attendance(me, query);
  }
  @ApiOperation({ summary: "Mark attendance for one or many people" })
  @Can("workforce", "create")
  @HttpCode(204)
  @Put("attendance")
  mark(@Me() me: Principal, @Body() body: AttendanceBody) {
    return this.workforce.mark(me, body);
  }
}

@Module({ imports: [ExpensesModule], controllers: [WorkforceController], providers: [WorkforceService], exports: [WorkforceService] })
export class WorkforceModule {}
