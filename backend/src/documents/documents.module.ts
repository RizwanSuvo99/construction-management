import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, Param, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ActivityService } from "../activity/activity.service.js";
import { badRequest, gone } from "../common/app-error.js";
import { fromIso } from "../common/dates.js";
import { Can, ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { DOCUMENT, toDocument } from "../common/serialize.js";
import { Day, Id, OneOf, OptionalId, OptionalOneOf, OptionalText, Text } from "../common/validation.js";
import { DOCUMENT_TYPES } from "../common/words.js";
import { FilesService } from "../files/files.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

export class DocumentBody {
  @Text() title: string;
  @OneOf(DOCUMENT_TYPES) type: string;
  @Id() projectId: string;
  @OptionalId() expenseId?: string;
  @Id() fileId: string;
  @Day() uploadedAt: string;
  @OptionalText(5000) notes: string;
}
export class DocumentQuery extends ListQuery {
  @OptionalId() projectId?: string;
  @OptionalId() expenseId?: string;
  @OptionalOneOf(DOCUMENT_TYPES) type?: string;
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
  ) {}

  async list(me: Principal, query: DocumentQuery) {
    const where: Prisma.DocumentWhereInput = { AND: [me.inProjects, { projectId: query.projectId, expenseId: query.expenseId, type: query.type }, searchIn(query.search, (has) => [{ title: has }, { type: has }, { notes: has }, { file: { name: has } }, { project: { name: has } }])] };
    const { field, direction } = sortOf(query, ["uploadedAt", "title", "type"], "-uploadedAt");
    const [rows, total] = await Promise.all([this.prisma.document.findMany({ where, include: DOCUMENT, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.document.count({ where })]);
    return new Page(rows.map(toDocument), total, query);
  }

  async save(me: Principal, body: DocumentBody, id?: string) {
    me.assertProject(body.projectId);
    const { row, before } = await this.prisma.$transaction(async (tx) => {
      const before = id ? await tx.document.findFirst({ where: { id, ...me.inProjects } }) : null;
      if (id && !before) throw gone("document");
      if (!(await tx.project.count({ where: { id: body.projectId } }))) throw gone("project");
      if (body.expenseId && !(await tx.expense.count({ where: { id: body.expenseId, projectId: body.projectId } }))) throw badRequest("The linked bill belongs to another project.");
      await this.files.check(tx, me, [body.fileId], { document: { id: id ?? "" } });
      const data = { ...body, expenseId: body.expenseId ?? null, uploadedAt: fromIso(body.uploadedAt) };
      const row = id ? await tx.document.update({ where: { id }, data, include: DOCUMENT }) : await tx.document.create({ data: { ...data, uploadedById: me.id }, include: DOCUMENT });
      await this.activity.log(tx, me, { action: id ? "updated" : "uploaded", module: "documents", record: row.title, projectId: row.projectId, description: id ? "Edited document details" : `Uploaded ${row.file.name}` });
      return { row, before };
    });
    await this.files.purge([before?.fileId]);
    return toDocument(row);
  }

  async remove(me: Principal, id: string) {
    const fileId = await this.prisma.$transaction(async (tx) => {
      const row = await tx.document.findFirst({ where: { id, ...me.inProjects } });
      if (!row) throw gone("document");
      await tx.document.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "documents", record: row.title, projectId: row.projectId, description: "Deleted a document" });
      return row.fileId;
    });
    await this.files.purge([fileId]);
  }
}

@ApiTags("Documents")
@Controller("documents")
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Can("documents", "view")
  @Get()
  list(@Me() me: Principal, @Query() query: DocumentQuery) {
    return this.documents.list(me, query);
  }
  @Can("documents", "create")
  @Post()
  create(@Me() me: Principal, @Body() body: DocumentBody) {
    return this.documents.save(me, body);
  }
  @Can("documents", "edit")
  @Put(":id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: DocumentBody) {
    return this.documents.save(me, body, id);
  }
  @Can("documents", "delete")
  @HttpCode(204)
  @Delete(":id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.documents.remove(me, id);
  }
}

@Module({ controllers: [DocumentsController], providers: [DocumentsService], exports: [DocumentsService] })
export class DocumentsModule {}
