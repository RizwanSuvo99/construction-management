import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Can, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { RoleBody, UserBody, UserQuery } from "./users.dto.js";
import { UsersService } from "./users.service.js";

@ApiTags("Users and roles")
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Can("users", "view")
  @Get("users")
  list(@Query() query: UserQuery) {
    return this.users.list(query);
  }
  @ApiOperation({ summary: "Create a user and a one-time link to set the password" })
  @Can("users", "create")
  @Post("users")
  create(@Me() me: Principal, @Body() body: UserBody) {
    return this.users.create(me, body);
  }
  @Can("users", "edit")
  @Put("users/:id")
  update(@Me() me: Principal, @Param("id") id: string, @Body() body: UserBody) {
    return this.users.update(me, id, body);
  }
  @Can("users", "delete")
  @HttpCode(204)
  @Delete("users/:id")
  remove(@Me() me: Principal, @Param("id") id: string) {
    return this.users.remove(me, id);
  }
  @ApiOperation({ summary: "A new one-time password link for someone who forgot theirs" })
  @Can("users", "edit")
  @Post("users/:id/password-link")
  passwordLink(@Me() me: Principal, @Param("id") id: string) {
    return this.users.createPasswordLink(me, id);
  }
  @Can("users", "view")
  @Get("roles")
  roles() {
    return this.users.roles();
  }
  @Can("users", "create")
  @Post("roles")
  createRole(@Me() me: Principal, @Body() body: RoleBody) {
    return this.users.saveRole(me, body);
  }
  @Can("users", "edit")
  @Put("roles/:id")
  updateRole(@Me() me: Principal, @Param("id") id: string, @Body() body: RoleBody) {
    return this.users.saveRole(me, body, id);
  }
  @Can("users", "delete")
  @HttpCode(204)
  @Delete("roles/:id")
  removeRole(@Me() me: Principal, @Param("id") id: string) {
    return this.users.removeRole(me, id);
  }
}
