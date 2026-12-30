import { Controller, Get, Global, Injectable, Module, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ListQuery, Me, Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { toActivity } from "../common/serialize.js";
import { OptionalDay, OptionalId, OptionalOneOf } from "../common/validation.js";
import { ACTIVITY_ACTIONS, MODULES } from "../common/words.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { ActivityService } from "./activity.service.js";

export class ActivityQuery extends ListQuery {
  @OptionalId() projectId?: string;
  @OptionalId() userId?: string;
  @OptionalOneOf(MODULES) module?: string;
  @OptionalOneOf(ACTIVITY_ACTIONS) action?: string;
  @OptionalDay() from?: string;
  @OptionalDay() to?: string;
}

/** Entries about modules and projects the reader can open. */
export const visibleActivity = (me: Principal): Prisma.ActivityLogWhereInput => ({
  module: { in: MODULES.filter((module) => me.can(module, "view")) },
  ...(me.allProjects ? {} : { OR: [{ projectId: null }, { projectId: { in: [...me.projectIds] } }] }),
});

@Injectable()
export class ActivityReader {
  constructor(private readonly prisma: PrismaService) {}

  async list(me: Principal, query: ActivityQuery) {
    const where: Prisma.ActivityLogWhereInput = {
      AND: [
        visibleActivity(me),
        { projectId: query.projectId, userId: query.userId, module: query.module, action: query.action, at: query.from || query.to ? { gte: query.from && new Date(query.from), lt: query.to && new Date(Date.parse(query.to) + 86_400_000) } : undefined },
        searchIn(query.search, (has) => [{ record: has }, { description: has }, { user: { name: has } }]),
      ],
    };
    const { direction } = sortOf(query, ["at"], "-at");
    const [rows, total] = await Promise.all([this.prisma.activityLog.findMany({ where, orderBy: [{ at: direction }, { id: "asc" }], ...slice(query) }), this.prisma.activityLog.count({ where })]);
    return new Page(rows.map(toActivity), total, query);
  }
}

@ApiTags("Activity")
@Controller("activity")
export class ActivityController {
  constructor(private readonly reader: ActivityReader) {}

  @ApiOperation({ summary: "Who changed what, newest first, for the modules and projects you can open" })
  @Get()
  list(@Me() me: Principal, @Query() query: ActivityQuery) {
    return this.reader.list(me, query);
  }
}

@Global()
@Module({ controllers: [ActivityController], providers: [ActivityService, ActivityReader], exports: [ActivityService] })
export class ActivityModule {}
