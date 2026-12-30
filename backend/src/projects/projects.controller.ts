import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Can, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { CreateProjectBody, NextCodeQuery, ProgressBody, ProjectBody, ProjectQuery, StageBody } from "./projects.dto.js";
import { ProjectsService } from "./projects.service.js";

@ApiTags("Projects")
@Controller()
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Can("projects", "view")
  @Get("projects")
  list(@Me() me: Principal, @Query() query: ProjectQuery) {
    return this.projects.list(me, query);
  }

  @ApiOperation({ summary: "A free project code for a district and type" })
  @Can("projects", "create")
  @Get("projects/next-code")
  nextCode(@Query() query: NextCodeQuery) {
    return this.projects.nextCode(query.district, query.type);
  }

  @Can("projects", "view")
  @Get("projects/:id")
  find(@Me() me: Principal, @Param("id") id: string) {
    return this.projects.find(me, id);
  }

  @ApiOperation({ summary: "Create a project with its ten stages and, if given, a first investment" })
  @Can("projects", "create")
  @Post("projects")
  create(@Me() me: Principal, @Body() body: CreateProjectBody) {
    return this.projects.create(me, body);
  }

  @Can("projects", "edit")
  @Put("projects/:id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: ProjectBody) {
    return this.projects.update(me, id, body);
  }

  @Can("projects", "delete")
  @HttpCode(200)
  @Post("projects/:id/archive")
  archive(@Me() me: Principal, @Param("id") id: string) {
    return this.projects.setArchived(me, id, true);
  }

  @Can("projects", "delete")
  @HttpCode(200)
  @Post("projects/:id/restore")
  restore(@Me() me: Principal, @Param("id") id: string) {
    return this.projects.setArchived(me, id, false);
  }

  @Can("projects", "view")
  @Get("projects/:id/progress")
  progress(@Me() me: Principal, @Param("id") id: string) {
    return this.projects.progress(me, id);
  }

  @ApiOperation({ summary: "Record a site update and move its stage" })
  @Can("projects", "edit")
  @Post("projects/:id/progress")
  addProgress(@Me() me: Principal, @Param("id") id: string, @Body() body: ProgressBody) {
    return this.projects.addProgress(me, id, body);
  }

  @ApiOperation({ summary: "Delete a site update. Its stage keeps the current percentage." })
  @Can("projects", "delete")
  @HttpCode(204)
  @Delete("progress/:id")
  removeProgress(@Me() me: Principal, @Param("id") id: string) {
    return this.projects.removeProgress(me, id);
  }

  @Can("projects", "edit")
  @Put("stages/:id")
  updateStage(@Me() me: Principal, @Param("id") id: string, @Body() body: StageBody) {
    return this.projects.updateStage(me, id, body);
  }
}
