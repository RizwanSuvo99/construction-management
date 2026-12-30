import { Injectable } from "@nestjs/common";
import { ActivityService } from "../activity/activity.service.js";
import { badRequest, conflict, gone } from "../common/app-error.js";
import { Clock, dateOrNull, fromIso, isoOrUndefined } from "../common/dates.js";
import { Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { PROGRESS, PROJECT, toProgress, toProject, toStage } from "../common/serialize.js";
import { STAGES } from "../common/words.js";
import { FilesService } from "../files/files.service.js";
import { lock, nextNumber, PrismaService, type Tx } from "../prisma/prisma.service.js";
import type { CreateProjectBody, ProgressBody, ProjectBody, ProjectQuery, StageBody } from "./projects.dto.js";

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
    private readonly clock: Clock,
  ) {}

  async list(me: Principal, query: ProjectQuery) {
    const where = {
      ...(me.allProjects ? {} : { id: { in: [...me.projectIds] } }),
      archived: query.archived ?? false,
      status: query.status,
      type: query.type,
      division: query.division,
      district: query.district,
      ...searchIn(query.search, (has) => [{ name: has }, { code: has }, { type: has }, { district: has }, { upazila: has }, { address: has }]),
    };
    const { field, direction } = sortOf(query, ["code", "name", "status", "startDate", "expectedEndDate"], "code");
    const [rows, total] = await Promise.all([this.prisma.project.findMany({ where, include: PROJECT, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.project.count({ where })]);
    return new Page(rows.map(toProject), total, query);
  }

  /** A project with its stages and money, as its own page shows it. */
  async find(me: Principal, id: string) {
    me.assertProject(id);
    const row = await this.prisma.project.findUnique({ where: { id }, include: { ...PROJECT, stages: { orderBy: { order: "asc" } } } });
    if (!row) throw gone("project");
    return { ...toProject(row), stages: row.stages.map(toStage) };
  }

  /** e.g. "Cumilla", "Residential" becomes CUM-RES-011. Counts every project, including ones this user cannot see. */
  async nextCode(district: string, type: string) {
    const part = (value: string) => value.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase().padEnd(3, "X");
    const codes = await this.prisma.project.findMany({ select: { code: true } });
    const highest = codes.reduce((max, { code }) => Math.max(max, Number(/(\d{1,6})$/.exec(code)?.[1] ?? 0)), 0);
    return { code: `${part(district)}-${part(type)}-${String(highest + 1).padStart(3, "0")}` };
  }

  /** Checks shared by create and edit, and the columns both write. */
  private async columns(tx: Tx, me: Principal, body: ProjectBody, id: string) {
    if (body.expectedEndDate < body.startDate || (body.actualEndDate && body.actualEndDate < body.startDate)) throw badRequest("Completion is before the start date");
    if (body.status === "completed" && !body.actualEndDate) throw badRequest("A completed project needs its completion date");
    const { location, land, budget } = body;
    if ((location.latitude === undefined) !== (location.longitude === undefined)) throw badRequest("Enter both coordinates, or neither");
    const code = body.code.toUpperCase();
    if (await tx.project.count({ where: { code, id: { not: id } } })) throw conflict("Project code {0} is already in use.", code);
    if (body.managerId && !(await tx.employee.count({ where: { id: body.managerId } }))) throw gone("employee");
    await this.files.check(tx, me, [body.coverId], { coverOf: { id } });
    return {
      code,
      name: body.name,
      type: body.type,
      description: body.description,
      status: body.status,
      division: location.division,
      district: location.district,
      upazila: location.upazila,
      union: location.union,
      area: location.area,
      address: location.address,
      latitude: location.latitude ?? null,
      longitude: location.longitude ?? null,
      landArea: land.area,
      landUnit: land.unit,
      landPurchasePrice: land.purchasePrice,
      landRegistrationCost: land.registrationCost,
      landDevelopmentCost: land.developmentCost,
      landOwnership: land.ownership,
      budgetLand: budget.land,
      budgetConstruction: budget.construction,
      budgetAdditional: budget.additional,
      investmentNotes: body.investmentNotes,
      startDate: fromIso(body.startDate),
      expectedEndDate: fromIso(body.expectedEndDate),
      actualEndDate: dateOrNull(body.actualEndDate),
      managerId: body.managerId ?? null,
      coverId: body.coverId ?? null,
    };
  }

  async create(me: Principal, body: CreateProjectBody) {
    const project = await this.prisma.$transaction(async (tx) => {
      const { id } = await tx.project.create({
        data: {
          ...(await this.columns(tx, me, body, "")),
          stages: { create: STAGES.map((stage, index) => ({ name: stage.name, order: index + 1 })) },
          // Someone limited to certain projects must be able to see the one they just made.
          users: me.allProjects ? undefined : { create: { userId: me.id } },
        },
      });
      await this.files.replaceMany(tx, me, body.land.documentIds, { landProjectId: id });
      await this.activity.log(tx, me, { action: "created", module: "projects", record: body.name, projectId: id, description: "Created the project" });
      if (body.initialInvestment > 0) {
        const today = this.clock.today();
        await tx.investment.create({
          data: {
            number: await nextNumber(tx, "INV"),
            projectId: id,
            purpose: "construction",
            source: "Initial investment",
            amount: body.initialInvestment,
            date: fromIso(body.startDate > today ? today : body.startDate),
            method: "Bank transfer",
            notes: body.investmentNotes,
          },
        });
      }
      return tx.project.findUniqueOrThrow({ where: { id }, include: PROJECT });
    });
    return toProject(project);
  }

  async update(me: Principal, id: string, body: ProjectBody) {
    me.assertProject(id);
    const { project, dropped } = await this.prisma.$transaction(async (tx) => {
      const before = await tx.project.findUnique({ where: { id } });
      if (!before) throw gone("project");
      await tx.project.update({ where: { id }, data: await this.columns(tx, me, body, id) });
      const dropped = await this.files.replaceMany(tx, me, body.land.documentIds, { landProjectId: id });
      await this.activity.log(tx, me, { action: "updated", module: "projects", record: body.name, projectId: id, description: "Edited project details" });
      return { project: await tx.project.findUniqueOrThrow({ where: { id }, include: PROJECT }), dropped: [before.coverId, ...dropped] };
    });
    await this.files.purge(dropped);
    return toProject(project);
  }

  async setArchived(me: Principal, id: string, archived: boolean) {
    me.assertProject(id);
    const project = await this.prisma.$transaction(async (tx) => {
      const row = await tx.project.update({ where: { id }, data: { archived }, include: PROJECT });
      await this.activity.log(tx, me, { action: archived ? "archived" : "restored", module: "projects", record: row.name, projectId: id, description: archived ? "Archived the project" : "Restored the project" });
      return row;
    });
    return toProject(project);
  }

  private stageStatus(percent: number, expectedEndDate?: string) {
    if (percent >= 100) return "completed";
    if (percent <= 0) return "not-started";
    return expectedEndDate && expectedEndDate < this.clock.today() ? "delayed" : "in-progress";
  }

  async updateStage(me: Principal, id: string, body: StageBody) {
    for (const end of [body.expectedEndDate, body.actualEndDate]) if (body.startDate && end && end < body.startDate) throw badRequest("The end date is before the start date");
    return this.prisma.$transaction(async (tx) => {
      const stage = await tx.stage.findUnique({ where: { id } });
      me.assertProject(stage?.projectId ?? "", "stage");
      if (!stage) throw gone("stage");
      const row = await tx.stage.update({
        where: { id },
        data: {
          startDate: dateOrNull(body.startDate),
          expectedEndDate: dateOrNull(body.expectedEndDate),
          actualEndDate: body.percent >= 100 ? fromIso(body.actualEndDate ?? this.clock.today()) : null,
          percent: body.percent,
          status: this.stageStatus(body.percent, body.expectedEndDate),
          description: body.description,
        },
      });
      await this.activity.log(tx, me, { action: "updated", module: "projects", record: stage.name, projectId: stage.projectId, description: `Set ${stage.name.toLowerCase()} to ${body.percent}%` });
      return toStage(row);
    });
  }

  async progress(me: Principal, projectId: string) {
    me.assertProject(projectId);
    const rows = await this.prisma.progressUpdate.findMany({ where: { projectId }, include: PROGRESS, orderBy: [{ date: "desc" }, { createdAt: "desc" }] });
    return rows.map(toProgress);
  }

  /** Records a site update and moves the stage to the reported percentage. */
  async addProgress(me: Principal, projectId: string, body: ProgressBody) {
    me.assertProject(projectId);
    return this.prisma.$transaction(async (tx) => {
      await lock(tx, `stage:${body.stageId}`);
      const stage = await tx.stage.findUnique({ where: { id: body.stageId } });
      if (!stage || stage.projectId !== projectId) throw gone("stage");
      const status = this.stageStatus(body.percent, isoOrUndefined(stage.expectedEndDate));
      const { id } = await tx.progressUpdate.create({ data: { projectId, stageId: stage.id, percent: body.percent, date: fromIso(body.date), notes: body.notes, authorId: me.id } });
      await this.files.replaceMany(tx, me, body.photoIds, { progressId: id });
      await tx.stage.update({ where: { id: stage.id }, data: { percent: body.percent, status, startDate: stage.startDate ?? fromIso(body.date), actualEndDate: status === "completed" ? fromIso(body.date) : null } });
      await this.activity.log(tx, me, { action: "updated", module: "projects", record: stage.name, projectId, description: `Moved ${stage.name.toLowerCase()} from ${Number(stage.percent)}% to ${body.percent}%` });
      return toProgress(await tx.progressUpdate.findUniqueOrThrow({ where: { id }, include: PROGRESS }));
    });
  }

  async removeProgress(me: Principal, id: string) {
    const photos = await this.prisma.$transaction(async (tx) => {
      const row = await tx.progressUpdate.findUnique({ where: { id }, include: PROGRESS });
      if (!row || !me.sees(row.projectId)) throw gone("progress update");
      await tx.progressUpdate.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "projects", record: "Progress update", projectId: row.projectId, description: "Deleted a progress update" });
      return row.photos.map((photo) => photo.id);
    });
    await this.files.purge(photos);
  }
}
