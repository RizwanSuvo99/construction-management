import { Injectable } from "@nestjs/common";
import { ActivityService } from "../activity/activity.service.js";
import type { ProfileBody } from "../auth/auth.controller.js";
import { AuthService } from "../auth/auth.service.js";
import { conflict, forbidden, gone } from "../common/app-error.js";
import { Page, searchIn, slice, sortOf } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { ROLE, toRole, toUser, USER } from "../common/serialize.js";
import { SUPER_ADMIN_ROLE } from "../common/words.js";
import { FilesService } from "../files/files.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { lock, PrismaService, type Tx } from "../prisma/prisma.service.js";
import type { RoleBody, UserBody, UserQuery } from "./users.dto.js";

const LIVE = { deletedAt: null } satisfies Prisma.UserWhereInput;

interface Access {
  roleId: string;
  allProjects: boolean;
  projectIds: string[];
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
    private readonly auth: AuthService,
  ) {}

  /* ------------------------------------------------------------ yourself */

  async profile(me: Principal) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: me.id }, include: { ...USER, role: { include: ROLE } } });
    return { ...toUser(user), role: toRole(user.role), viewer: me.viewer };
  }

  /** Your own details can be edited without access to user management. */
  async updateProfile(me: Principal, body: ProfileBody) {
    const { user, before } = await this.prisma.$transaction(async (tx) => {
      await lock(tx, "users");
      await this.assertEmailFree(tx, body.email, me.id);
      await this.files.check(tx, me, [body.photoId], { user: { id: me.id } });
      const before = await tx.user.findUniqueOrThrow({ where: { id: me.id } });
      return { before, user: await tx.user.update({ where: { id: me.id }, data: { ...body, photoId: body.photoId ?? null }, include: USER }) };
    });
    await this.files.purge([before.photoId]);
    return toUser(user);
  }

  /* --------------------------------------------------------------- users */

  async list(query: UserQuery) {
    const where: Prisma.UserWhereInput = { ...LIVE, roleId: query.roleId, active: query.active, ...searchIn(query.search, (has) => [{ name: has }, { email: has }, { phone: has }, { role: { name: has } }]) };
    const { field, direction } = sortOf(query, ["name", "email", "lastActiveAt"], "name");
    const [rows, total] = await Promise.all([this.prisma.user.findMany({ where, include: USER, orderBy: [{ [field]: direction }, { id: "asc" }], ...slice(query) }), this.prisma.user.count({ where })]);
    return new Page(rows.map(toUser), total, query);
  }

  /** New people get a one-time link to choose their own password, so nobody else ever knows it. */
  create(me: Principal, body: UserBody) {
    return this.prisma.$transaction(async (tx) => {
      await lock(tx, "users");
      await this.assertEmailFree(tx, body.email);
      await this.assertWithin(tx, me, body);
      const { projectIds, ...data } = body;
      const user = await tx.user.create({ data: { ...data, projects: { create: this.projects(body).map((projectId) => ({ projectId })) } }, include: USER });
      await this.activity.log(tx, me, { action: "created", module: "users", record: user.name, description: "Created a user" });
      return { user: toUser(user), passwordLink: await this.auth.createPasswordLink(tx, user.id) };
    });
  }

  update(me: Principal, id: string, body: UserBody) {
    return this.prisma.$transaction(async (tx) => {
      const before = await this.manageable(tx, me, id);
      await this.assertEmailFree(tx, body.email, id);
      if (id === me.id && !body.active) throw conflict("You cannot deactivate the account you are using.");
      await this.assertWithin(tx, me, body);
      if (!(body.active && body.roleId === SUPER_ADMIN_ROLE)) await this.assertAdminRemains(tx, id);
      const { projectIds, ...data } = body;
      const user = await tx.user.update({ where: { id }, data: { ...data, projects: { deleteMany: {}, create: this.projects(body).map((projectId) => ({ projectId })) } }, include: USER });
      if (before.active && !body.active) await this.signOut(tx, id);
      await this.activity.log(tx, me, { action: "updated", module: "users", record: user.name, description: "Edited user access" });
      return toUser(user);
    });
  }

  /** The row stays, hidden, because uploads and the activity log point to it. */
  remove(me: Principal, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.manageable(tx, me, id);
      if (id === me.id) throw conflict("You cannot delete the account you are using.");
      await this.assertAdminRemains(tx, id);
      await tx.user.update({ where: { id }, data: { deletedAt: new Date(), active: false, passwordHash: null, projects: { deleteMany: {} }, passwordLinks: { deleteMany: {} } } });
      await this.signOut(tx, id);
      await this.activity.log(tx, me, { action: "deleted", module: "users", record: user.name, description: "Deleted a user" });
    });
  }

  /** A fresh one-time link. The current password keeps working until the link is used. */
  createPasswordLink(me: Principal, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.manageable(tx, me, id);
      if (!user.active) throw conflict("Turn the account on before creating a password link.");
      await this.activity.log(tx, me, { action: "updated", module: "users", record: user.name, description: "Created a password link" });
      return this.auth.createPasswordLink(tx, id);
    });
  }

  /* --------------------------------------------------------------- roles */

  async roles() {
    return (await this.prisma.role.findMany({ include: ROLE, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })).map(toRole);
  }

  saveRole(me: Principal, body: RoleBody, id?: string) {
    return this.prisma.$transaction(async (tx) => {
      await lock(tx, "users");
      if (id === SUPER_ADMIN_ROLE) throw conflict("Super Admin always has full access and cannot be changed.");
      if (id) await this.assertRoleWithin(tx, me, id);
      const wanted = body.permissions.flatMap(({ module, actions }) => [...new Set(actions)].map((action) => ({ module, action })));
      if (wanted.some(({ module, action }) => !me.permissions.has(`${module}:${action}`))) throw forbidden("You cannot give a role more access than you have yourself.");
      if (await tx.role.count({ where: { id: id && { not: id }, name: { equals: body.name, mode: "insensitive" } } })) throw conflict("A role named {0} already exists.", body.name);
      const data = { name: body.name, description: body.description };
      const role = id
        ? await tx.role.update({ where: { id }, data: { ...data, permissions: { deleteMany: {}, create: wanted } }, include: ROLE })
        : await tx.role.create({ data: { ...data, permissions: { create: wanted } }, include: ROLE });
      await this.activity.log(tx, me, { action: id ? "updated" : "created", module: "users", record: role.name, description: id ? "Changed role permissions" : "Created a role" });
      return toRole(role);
    });
  }

  async removeRole(me: Principal, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await lock(tx, "users");
      const role = await tx.role.findUnique({ where: { id } });
      if (!role) throw gone("role");
      if (role.system) throw conflict("{0} is a default role and cannot be deleted.", role.name);
      if (await tx.user.count({ where: { roleId: id, ...LIVE } })) throw conflict("Move the users in {0} to another role first.", role.name);
      // Deleted people still name their last role. They can never sign in, so any role will do.
      await tx.user.updateMany({ where: { roleId: id }, data: { roleId: "role-viewer" } });
      await tx.role.delete({ where: { id } });
      await this.activity.log(tx, me, { action: "deleted", module: "users", record: role.name, description: "Deleted a role" });
    });
  }

  /* --------------------------------------------------------------- rules */

  private projects = (access: Access) => (access.allProjects ? [] : [...new Set(access.projectIds)]);
  private signOut = (tx: Tx, userId: string) => tx.session.updateMany({ where: { OR: [{ userId }, { viewAsUserId: userId }], revokedAt: null }, data: { viewAsUserId: null, revokedAt: new Date() } });

  private async assertEmailFree(tx: Tx, email: string, id?: string) {
    if (await tx.user.count({ where: { ...LIVE, id: id && { not: id }, email: { equals: email, mode: "insensitive" } } })) throw conflict("{0} already belongs to another user.", email);
  }

  /** Loads someone this person is allowed to manage. Holds the lock that keeps user changes one at a time. */
  private async manageable(tx: Tx, me: Principal, id: string) {
    await lock(tx, "users");
    const user = await tx.user.findFirst({ where: { id, ...LIVE }, include: { projects: true } });
    if (!user) throw gone("user");
    await this.assertWithin(tx, me, { ...user, projectIds: user.projects.map((entry) => entry.projectId) });
    return user;
  }

  /** Nobody can hand out, or take over, more access than they have. */
  private async assertWithin(tx: Tx, me: Principal, access: Access) {
    await this.assertRoleWithin(tx, me, access.roleId);
    if (me.allProjects) return;
    if (access.allProjects || access.projectIds.some((id) => !me.sees(id))) throw forbidden("You can only manage people within your own projects.");
  }

  private async assertRoleWithin(tx: Tx, me: Principal, roleId: string) {
    const role = await tx.role.findUnique({ where: { id: roleId }, include: { permissions: true } });
    if (!role) throw gone("role");
    if (me.role.id === SUPER_ADMIN_ROLE) return;
    if (roleId === SUPER_ADMIN_ROLE || role.permissions.some(({ module, action }) => !me.permissions.has(`${module}:${action}`))) throw forbidden("{0} has more access than your own role, so you cannot manage it.", role.name);
  }

  /** Someone must always be able to manage access. */
  private async assertAdminRemains(tx: Tx, changedId: string) {
    if (!(await tx.user.count({ where: { ...LIVE, roleId: SUPER_ADMIN_ROLE, active: true, id: { not: changedId } } }))) throw conflict("At least one active Super Admin is required.");
  }
}
