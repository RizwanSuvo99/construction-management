import { applyDecorators, type CallHandler, createParamDecorator, type ExecutionContext, Injectable, type NestInterceptor, SetMetadata, StreamableFile } from "@nestjs/common";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";
import type { Request } from "express";
import { map } from "rxjs";
import type { Principal } from "./principal.js";
import type { ModuleKey, PermissionAction } from "./words.js";

export interface AuthedRequest extends Request {
  principal: Principal;
}

/** The signed-in user. */
export const Me = createParamDecorator((_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthedRequest>().principal);

export const PUBLIC = "public";
/** Open without signing in. */
export const Public = () => SetMetadata(PUBLIC, true);
export const OWN_ACCOUNT = "own-account";
/** A change that is allowed while a Super Admin views the app as someone else. */
export const AllowWhileViewing = () => SetMetadata(OWN_ACCOUNT, true);
export const CAN = "can";
/** Permission a route needs, checked before the handler runs. */
export const Can = (module: ModuleKey, action: PermissionAction) => applyDecorators(SetMetadata(CAN, [module, action]));

/* -------------------------------------------------------------- responses */

/** One page of a list. Everything else is sent as `{ data }`. */
export class Page<T> {
  readonly meta: { page: number; pageSize: number; total: number; pages: number };
  constructor(
    readonly data: T[],
    total: number,
    query: { page: number; pageSize: number },
  ) {
    this.meta = { page: query.page, pageSize: query.pageSize, total, pages: Math.max(1, Math.ceil(total / query.pageSize)) };
  }
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((value: unknown) => (value instanceof Page || value instanceof StreamableFile ? value : value === undefined ? undefined : { data: value })));
  }
}

/* ------------------------------------------------------------------ lists */

export class ListQuery {
  @ApiPropertyOptional({ default: 1 }) @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @ApiPropertyOptional({ default: 25, maximum: 200 }) @Type(() => Number) @IsInt() @Min(1) @Max(200) pageSize: number = 25;
  @ApiPropertyOptional({ description: "Every word must appear somewhere in the record." }) @IsOptional() @IsString() @MaxLength(100) search?: string;
  @ApiPropertyOptional({ description: "Field to sort by. A leading minus sorts downwards, e.g. -date." }) @IsOptional() @Matches(/^-?[a-zA-Z]+$/) sort?: string;
}

export const slice = (query: ListQuery) => ({ skip: (query.page - 1) * query.pageSize, take: query.pageSize });

/** Resolves `sort` against the fields a list allows. Unknown names fall back to the default. */
export function sortOf<K extends string>(query: ListQuery, allowed: readonly K[], fallback: K | `-${K}`): { field: K; direction: "asc" | "desc" } {
  const parse = (text: string) => ({ field: text.replace(/^-/, "") as K, direction: text.startsWith("-") ? ("desc" as const) : ("asc" as const) });
  const wanted = parse(query.sort ?? fallback);
  return allowed.includes(wanted.field) ? wanted : parse(fallback);
}

/** Prisma condition: each word of the search is in at least one of the fields. */
export function searchIn(search: string | undefined, conditions: (contains: { contains: string; mode: "insensitive" }) => object[]) {
  const words = search?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words.length ? { AND: words.map((word) => ({ OR: conditions({ contains: word, mode: "insensitive" }) })) } : {};
}
