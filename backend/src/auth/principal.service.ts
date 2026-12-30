import { Injectable } from "@nestjs/common";
import { Principal } from "../common/principal.js";
import { SUPER_ADMIN_ROLE } from "../common/words.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

const WHO = { role: { include: { permissions: true } }, projects: { select: { projectId: true } } } satisfies Prisma.UserInclude;
const usable = (user: { active: boolean; deletedAt: Date | null }) => user.active && !user.deletedAt;

@Injectable()
export class PrincipalService {
  constructor(private readonly prisma: PrismaService) {}

  /** The person behind a session, or null once it is signed out, expired or its user is blocked. */
  async forSession(sessionId: string): Promise<Principal | null> {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId }, include: { user: { include: WHO }, viewAs: { include: WHO } } });
    if (!session || session.revokedAt || session.expiresAt < new Date() || !usable(session.user)) return null;
    const { user, viewAs } = session;
    const viewing = viewAs && usable(viewAs) && user.roleId === SUPER_ADMIN_ROLE ? viewAs : null;
    const shown = viewing ?? user;
    return new Principal(
      shown.id,
      shown.name,
      { id: shown.role.id, name: shown.role.name },
      new Set(shown.role.permissions.map((entry) => `${entry.module}:${entry.action}`)),
      shown.allProjects,
      shown.projects.map((entry) => entry.projectId),
      session.id,
      viewing ? { id: user.id, name: user.name } : undefined,
    );
  }
}
