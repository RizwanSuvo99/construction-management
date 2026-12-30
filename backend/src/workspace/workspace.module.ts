import { createHash } from "node:crypto";
import { Controller, Get, Injectable, Module, Query } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsArray, IsIn, IsOptional } from "class-validator";
import { visibleActivity } from "../activity/activity.module.js";
import { Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { READERS, visibleBills } from "../common/readers.js";
import { DOCUMENT, EMPLOYEE, EXPENSE, INVESTMENT, PROGRESS, PROJECT, ROLE, SETTINGS, toActivity, toAttendance, toCategory, toDocument, toEmployee, toExpense, toInvestment, toMaterial, toMovement, toPayment, toProgress, toProject, toRole, toSettings, toStage, toSupplier, toUser, USER } from "../common/serialize.js";
import { SUPER_ADMIN_ROLE } from "../common/words.js";
import type { Env } from "../config.js";
import { Prisma } from "../generated/prisma/client.js";
import { PrismaService, type Tx } from "../prisma/prisma.service.js";
import { visiblePeople } from "../workforce/workforce.module.js";

export const COLLECTIONS = ["projects", "categories", "expenses", "investments", "payments", "materials", "inventory", "suppliers", "employees", "attendance", "documents", "stages", "progress", "users", "roles", "activity", "capital"] as const;
type Collection = (typeof COLLECTIONS)[number];

export class WorkspaceQuery {
  @ApiPropertyOptional({ description: "Comma separated collections. Leave out for all of them.", example: "expenses,payments" })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.split(",").filter(Boolean) : value))
  @IsArray()
  @IsIn(COLLECTIONS, { each: true })
  only?: Collection[];
}

/** The log is the only collection that grows without end. Older entries are read through GET /activity. */
const RECENT_ACTIVITY = 2000;

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** The records this person's screens need, all from the same moment. What they may not see is never sent. */
  load(me: Principal, only: readonly Collection[] = COLLECTIONS) {
    return this.prisma.$transaction(
      async (tx) => {
        const loaders = this.loaders(tx, me);
        const result: Record<string, unknown> = {};
        for (const name of COLLECTIONS) if (only.includes(name)) result[name] = await loaders[name]();
        const [settings, reads] = [await tx.settings.findUniqueOrThrow({ where: { id: 1 }, include: SETTINGS }), await tx.notificationRead.findMany({ where: { userId: me.id }, select: { notificationId: true } })];
        result.settings = { ...toSettings(settings), currentUserId: me.id, readNotificationIds: reads.map((row) => row.notificationId) };
        result.session = await this.session(tx, me);
        return result;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 20_000 },
    );
  }

  private async session(tx: Tx, me: Principal) {
    const realId = me.viewer?.id ?? me.id;
    const isAdmin = !!me.viewer || me.role.id === SUPER_ADMIN_ROLE;
    const others = isAdmin ? await tx.user.findMany({ where: { active: true, deletedAt: null, id: { not: realId } }, select: { id: true, name: true, role: { select: { name: true } } }, orderBy: { name: "asc" } }) : [];
    return {
      viewer: me.viewer,
      viewAs: others.map((user) => ({ id: user.id, name: user.name, role: user.role.name })),
      sampleReset: this.config.get("ALLOW_SAMPLE_RESET", { infer: true }),
      /** Changes when this person's rights do, so the web app knows to load everything again. */
      access: createHash("sha256").update([me.id, ...[...me.permissions].sort(), String(me.allProjects), ...[...me.projectIds].sort()].join("|")).digest("base64url").slice(0, 16),
    };
  }

  private loaders(tx: Tx, me: Principal): Record<Collection, () => Promise<unknown>> {
    const sees = (modules: Parameters<Principal["canViewAny"]>[0], load: () => Promise<unknown>) => async () => (me.canViewAny(modules) ? load() : []);
    const money = me.canViewAny(READERS.projectMoney);
    const own = me.allProjects ? {} : { id: { in: [...me.projectIds] } };
    return {
      projects: sees(READERS.projects, async () =>
        (await tx.project.findMany({ where: own, include: PROJECT, orderBy: [{ createdAt: "asc" }, { code: "asc" }] })).map(toProject).map((row) =>
          money ? row : { ...row, budget: { land: 0, construction: 0, additional: 0 }, land: { ...row.land, purchasePrice: 0, registrationCost: 0, developmentCost: 0, documents: [] }, investmentNotes: "" },
        ),
      ),
      categories: async () => (await tx.expenseCategory.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(toCategory),
      expenses: async () => (await tx.expense.findMany({ where: visibleBills(me), include: EXPENSE, orderBy: { number: "asc" } })).map(toExpense),
      payments: async () => (await tx.payment.findMany({ where: { expense: visibleBills(me) }, orderBy: { number: "asc" } })).map(toPayment),
      investments: sees(READERS.investments, async () => (await tx.investment.findMany({ where: me.inProjects, include: INVESTMENT, orderBy: { number: "asc" } })).map(toInvestment)),
      materials: sees(READERS.materials, async () => (await tx.material.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(toMaterial)),
      inventory: sees(READERS.stock, async () => (await tx.stockMovement.findMany({ where: me.inProjects, orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }] })).map(toMovement)),
      suppliers: sees(READERS.suppliers, async () => (await tx.supplier.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(toSupplier)),
      employees: sees(READERS.employees, async () =>
        (await tx.employee.findMany({ where: visiblePeople(me), include: EMPLOYEE, orderBy: { code: "asc" } })).map(toEmployee).map((row) => (me.can("workforce", "view") ? row : { ...row, phone: "", address: "", wage: 0, photo: undefined })),
      ),
      attendance: sees(["workforce"], async () => (await tx.attendance.findMany({ where: me.inProjects, orderBy: { date: "asc" } })).map(toAttendance)),
      documents: sees(["documents"], async () => (await tx.document.findMany({ where: me.inProjects, include: DOCUMENT, orderBy: [{ uploadedAt: "asc" }, { id: "asc" }] })).map(toDocument)),
      stages: sees(READERS.stages, async () => (await tx.stage.findMany({ where: me.inProjects, orderBy: [{ projectId: "asc" }, { order: "asc" }] })).map(toStage)),
      progress: sees(["projects"], async () => (await tx.progressUpdate.findMany({ where: me.inProjects, include: PROGRESS, orderBy: [{ date: "asc" }, { createdAt: "asc" }] })).map(toProgress)),
      // Names appear beside log entries and uploads for everyone; contact details and access only for people who manage users.
      users: async () => {
        const all = me.can("users", "view");
        return (await tx.user.findMany({ where: { deletedAt: null }, include: USER, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }))
          .map(toUser)
          .map((row) => (all || row.id === me.id ? row : { ...row, email: "", phone: "", roleId: "", allProjects: false, projectIds: [], lastActiveAt: undefined, hasPassword: true }));
      },
      roles: async () => (await tx.role.findMany({ where: me.can("users", "view") ? {} : { id: me.role.id }, include: ROLE, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(toRole),
      activity: async () => (await tx.activityLog.findMany({ where: visibleActivity(me), orderBy: [{ at: "desc" }, { id: "asc" }], take: RECENT_ACTIVITY })).map(toActivity),
      // Money in for each project, for screens that show the balance but may not list investments.
      capital: async () =>
        money
          ? (await tx.investment.groupBy({ by: ["projectId", "purpose"], where: me.inProjects, _sum: { amount: true } })).map((row) => ({ projectId: row.projectId, purpose: row.purpose, amount: Number(row._sum.amount) }))
          : [],
    };
  }
}

@ApiTags("Workspace")
@Controller("workspace")
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @ApiOperation({ summary: "Everything the signed-in user's screens need, limited to what they may see" })
  @Get()
  load(@Me() me: Principal, @Query() query: WorkspaceQuery) {
    return this.workspace.load(me, query.only);
  }
}

@Module({ controllers: [WorkspaceController], providers: [WorkspaceService] })
export class WorkspaceModule {}
