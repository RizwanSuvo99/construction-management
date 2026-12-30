import { type ArgumentsHost, BadRequestException, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { AppError, type Arg } from "./app-error.js";

interface ErrorBody {
  status: number;
  message: string;
  key: string;
  args: Arg[];
  fields?: string[];
}

const body = (status: number, key: string, fields?: string[]): ErrorBody => ({ status, message: key, key, args: [], fields });

const GENERIC: Record<number, string> = {
  401: "Sign in to continue.",
  403: "You do not have permission to do this.",
  404: "This address does not exist.",
  413: "The file is larger than 15 MB.",
  429: "Too many attempts. Wait a minute and try again.",
};

/** Turns every failure into `{ error }`. Anything unexpected is logged and never described to the caller. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly log = new Logger("Error");

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const result = this.describe(error);
    if (response.headersSent) return response.end();
    response.status(result.status).json({ error: result });
  }

  private describe(error: unknown): ErrorBody {
    if (error instanceof AppError) return { status: error.getStatus(), message: error.message, key: error.key, args: error.args };
    if (error instanceof BadRequestException) {
      const detail = error.getResponse() as { message?: string | string[] };
      return body(400, "Some details are missing or not valid. Check them and try again.", [detail.message ?? []].flat());
    }
    if (error instanceof HttpException && error.getStatus() < 500) return body(error.getStatus(), GENERIC[error.getStatus()] ?? error.message);
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return body(HttpStatus.NOT_FOUND, "This record no longer exists.");
      if (error.code === "P2002") return body(HttpStatus.CONFLICT, "A record with these details already exists.");
      if (error.code === "P2003") return body(HttpStatus.CONFLICT, "Other records depend on this one, or a chosen record no longer exists.");
      if (error.code === "P2034") return body(HttpStatus.CONFLICT, "Someone else changed this at the same moment. Try again.");
    }
    this.log.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
    return body(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong on the server. Try again.");
  }
}
