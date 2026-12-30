import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config.js";

export const toIso = (date: Date) => date.toISOString().slice(0, 10);
export const isoOrUndefined = (date: Date | null) => (date ? toIso(date) : undefined);
/** A `yyyy-MM-dd` string as the UTC midnight that a `date` column holds. */
export const fromIso = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const dateOrNull = (iso: string | null | undefined) => (iso ? fromIso(iso) : null);

/** Today where the company works, whatever the server's own clock is set to. */
@Injectable()
export class Clock {
  private readonly format: Intl.DateTimeFormat;
  constructor(config: ConfigService<Env, true>) {
    this.format = new Intl.DateTimeFormat("en-CA", { timeZone: config.get("APP_TIMEZONE", { infer: true }), year: "numeric", month: "2-digit", day: "2-digit" });
  }
  today = () => this.format.format(new Date());
}
