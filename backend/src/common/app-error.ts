import { HttpException, HttpStatus } from "@nestjs/common";

export type Arg = string | number;

/** Fills {0}, {1} in order. */
export const fill = (key: string, args: Arg[]) => key.replace(/\{(\d)\}/g, (_, index) => String(args[Number(index)] ?? ""));

/**
 * An expected failure with a message people may read. `key` is the English
 * sentence with {0} for each value, so the web app can show it in Bangla.
 */
export class AppError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly key: string,
    readonly args: Arg[] = [],
  ) {
    super(fill(key, args), status);
  }
}

/** The request is fine but the records do not allow it. */
export const conflict = (key: string, ...args: Arg[]) => new AppError(HttpStatus.CONFLICT, key, args);
export const badRequest = (key: string, ...args: Arg[]) => new AppError(HttpStatus.BAD_REQUEST, key, args);
export const forbidden = (key: string, ...args: Arg[]) => new AppError(HttpStatus.FORBIDDEN, key, args);
export const unauthorized = (key: string, ...args: Arg[]) => new AppError(HttpStatus.UNAUTHORIZED, key, args);
/** Also used for records outside the user's projects, so their existence is not revealed. */
export const gone = (label: string) => new AppError(HttpStatus.NOT_FOUND, "This {0} no longer exists.", [label]);
