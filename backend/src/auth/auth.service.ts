import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import argon2 from "argon2";
import { badRequest, forbidden, unauthorized } from "../common/app-error.js";
import { sameText } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { SUPER_ADMIN_ROLE } from "../common/words.js";
import type { Env } from "../config.js";
import { PrismaService, type Tx } from "../prisma/prisma.service.js";
import { hashSecret, newSecret } from "./tokens.js";

/** Two tabs may refresh at the same moment. The one that loses the race is let through for this long. */
const ROTATION_GRACE_MS = 30_000;
const HOUR = 3_600_000;

export interface Tokens {
  access: string;
  /** Missing when another tab has just received the new one. */
  refresh?: string;
}

@Injectable()
export class AuthService {
  /** Checked when the email is unknown, so a wrong email takes as long as a wrong password. */
  private readonly decoy = argon2.hash(newSecret());

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  hash = (password: string) => argon2.hash(password);

  async login(email: string, password: string): Promise<Tokens> {
    const user = await this.prisma.user.findFirst({ where: { email: sameText(email), deletedAt: null } });
    const right = await argon2.verify(user?.passwordHash ?? (await this.decoy), password);
    if (!user?.passwordHash || !right) throw unauthorized("The email or password is not right.");
    if (!user.active) throw forbidden("This account is switched off. Ask a Super Admin to turn it on.");
    return this.open(user.id);
  }

  private async open(userId: string): Promise<Tokens> {
    const refresh = newSecret();
    const now = new Date();
    const [session] = await this.prisma.$transaction([
      this.prisma.session.create({ data: { userId, refreshHash: hashSecret(refresh), expiresAt: this.sessionEnd() } }),
      this.prisma.user.update({ where: { id: userId }, data: { lastActiveAt: now } }),
      this.prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: new Date(now.getTime() - 24 * HOUR) } }] } }),
    ]);
    return { access: await this.accessToken(session.id), refresh };
  }

  /** Swaps the refresh token for a new one. Using an old one again ends the session, as it may be stolen. */
  async refresh(secret: string | undefined): Promise<Tokens> {
    const expired = unauthorized("Your session has ended. Sign in again.");
    if (!secret) throw expired;
    const hash = hashSecret(secret);
    const session = await this.prisma.session.findFirst({ where: { OR: [{ refreshHash: hash }, { previousHash: hash }] }, include: { user: true } });
    if (!session || session.revokedAt || session.expiresAt < new Date() || !session.user.active || session.user.deletedAt) throw expired;

    if (session.refreshHash === hash) {
      const next = newSecret();
      const now = new Date();
      const swapped = await this.prisma.session.updateMany({ where: { id: session.id, refreshHash: hash }, data: { refreshHash: hashSecret(next), previousHash: hash, rotatedAt: now, expiresAt: this.sessionEnd() } });
      if (swapped.count) {
        await this.prisma.user.update({ where: { id: session.userId }, data: { lastActiveAt: now } });
        return { access: await this.accessToken(session.id), refresh: next };
      }
    } else if (Date.now() - session.rotatedAt.getTime() > ROTATION_GRACE_MS) {
      await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
      throw expired;
    }
    return { access: await this.accessToken(session.id) };
  }

  async logout(secret: string | undefined) {
    if (!secret) return;
    const hash = hashSecret(secret);
    await this.prisma.session.updateMany({ where: { OR: [{ refreshHash: hash }, { previousHash: hash }], revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async changePassword(me: Principal, current: string, next: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, current))) throw badRequest("The current password is not right.");
    if (current === next) throw badRequest("Choose a password that is different from the current one.");
    const passwordHash = await this.hash(next);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: me.id }, data: { passwordHash } }),
      // Every other browser has to sign in with the new password.
      this.prisma.session.updateMany({ where: { userId: me.id, id: { not: me.sessionId }, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.prisma.passwordLink.deleteMany({ where: { userId: me.id } }),
    ]);
  }

  /** One-time address for setting a password. An earlier link for the same person stops working. */
  async createPasswordLink(tx: Tx, userId: string) {
    const token = newSecret();
    const expiresAt = new Date(Date.now() + this.config.get("PASSWORD_LINK_HOURS", { infer: true }) * HOUR);
    await tx.passwordLink.deleteMany({ where: { userId } });
    await tx.passwordLink.create({ data: { userId, tokenHash: hashSecret(token), expiresAt } });
    return { token, expiresAt: expiresAt.toISOString() };
  }

  private async findLink(token: string) {
    const link = await this.prisma.passwordLink.findUnique({ where: { tokenHash: hashSecret(token) }, include: { user: true } });
    if (!link || link.usedAt || link.expiresAt < new Date() || link.user.deletedAt || !link.user.active) throw badRequest("This link has been used or has expired. Ask a Super Admin for a new one.");
    return link;
  }

  async describeLink(token: string) {
    const { user } = await this.findLink(token);
    return { name: user.name, email: user.email };
  }

  async setPassword(token: string, password: string): Promise<Tokens> {
    const link = await this.findLink(token);
    const passwordHash = await this.hash(password);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordLink.updateMany({ where: { id: link.id, usedAt: null }, data: { usedAt: new Date() } });
      if (!claimed.count) throw badRequest("This link has been used or has expired. Ask a Super Admin for a new one.");
      await tx.user.update({ where: { id: link.userId }, data: { passwordHash } });
      await tx.session.updateMany({ where: { userId: link.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    });
    return this.open(link.userId);
  }

  /** Starts or ends looking at the app as another user. Only for Super Admins, and nothing can be changed meanwhile. */
  async viewAs(me: Principal, userId: string | undefined) {
    const real = await this.prisma.user.findUniqueOrThrow({ where: { id: me.viewer?.id ?? me.id } });
    if (real.roleId !== SUPER_ADMIN_ROLE) throw forbidden("Only a Super Admin can view the app as someone else.");
    const target = userId && userId !== real.id ? await this.prisma.user.findFirst({ where: { id: userId, active: true, deletedAt: null } }) : null;
    if (userId && userId !== real.id && !target) throw badRequest("That user is not active.");
    await this.prisma.session.update({ where: { id: me.sessionId }, data: { viewAsUserId: target?.id ?? null } });
  }

  private sessionEnd = () => new Date(Date.now() + this.config.get("REFRESH_TOKEN_DAYS", { infer: true }) * 24 * HOUR);
  private accessToken = (sessionId: string) => this.jwt.signAsync({ sid: sessionId });
}
