import { type ExecutionContext, Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";

/**
 * Two limits. "default" counts requests from one address. "account" counts
 * sign-in attempts for one email whatever address they come from, because an
 * address can be faked behind a proxy.
 */
export const LIMITS = [
  { name: "default", ttl: 60_000, limit: 600 },
  { name: "account", ttl: 60_000, limit: 10, skipIf: (context: ExecutionContext) => !signInEmail(context) },
];

function signInEmail(context: ExecutionContext): string {
  const { path, body } = context.switchToHttp().getRequest<Request>();
  const email = (body as { email?: unknown } | undefined)?.email;
  return path.endsWith("/auth/login") && typeof email === "string" ? email.trim().toLowerCase().slice(0, 200) : "";
}

@Injectable()
export class ThrottleGuard extends ThrottlerGuard {
  protected override generateKey(context: ExecutionContext, address: string, name: string): string {
    return super.generateKey(context, name === "account" ? signInEmail(context) : address, name);
  }
}
