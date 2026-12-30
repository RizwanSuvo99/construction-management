import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { forbidden, unauthorized } from "../common/app-error.js";
import { type AuthedRequest, CAN, OWN_ACCOUNT, PUBLIC } from "../common/http.js";
import type { ModuleKey, PermissionAction } from "../common/words.js";
import { PrincipalService } from "./principal.service.js";
import { ACCESS_COOKIE } from "./tokens.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Runs on every route. The token only names the session: the user, role and
 * projects are read fresh, so blocking someone takes effect on their next request.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly principals: PrincipalService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const bearer = /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];
    const token = bearer ?? (request.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    if (!token) throw unauthorized("Sign in to continue.");
    const sessionId = await this.jwt.verifyAsync<{ sid: string }>(token).then(
      (claims) => claims.sid,
      () => null,
    );
    const principal = sessionId && (await this.principals.forSession(sessionId));
    if (!principal) throw unauthorized("Sign in to continue.");
    request.principal = principal;

    if (principal.viewer && !SAFE.has(request.method) && !this.reflector.getAllAndOverride<boolean>(OWN_ACCOUNT, targets)) {
      throw forbidden("You are viewing the app as {0}, so nothing can be changed. Go back to your own account first.", principal.name);
    }
    const needed = this.reflector.getAllAndOverride<[ModuleKey, PermissionAction] | undefined>(CAN, targets);
    if (needed) principal.assertCan(...needed);
    return true;
  }
}
