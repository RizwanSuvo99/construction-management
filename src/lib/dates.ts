import { t } from "@/i18n";
import { formatDate } from "./format";
import {
  addDays,
  differenceInCalendarDays,
  eachMonthOfInterval,
  endOfYear,
  format,
  parseISO,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";

const ISO = "yyyy-MM-dd";

export const toISODate = (date: Date) => format(date, ISO);
export const today = () => toISODate(new Date());
export const daysFromToday = (iso: string) =>
  differenceInCalendarDays(parseISO(iso), new Date());
export const shiftDate = (iso: string, days: number) => toISODate(addDays(parseISO(iso), days));

/* ISO dates compare correctly as strings, so ranges stay strings throughout. */
export interface DateRange {
  from?: string;
  to?: string;
}

export type RangePreset = "7d" | "30d" | "3m" | "6m" | "year" | "all" | "custom";

export const RANGE_LABELS: Record<RangePreset, string> = {
  "7d": t("Last 7 days"),
  "30d": t("Last 30 days"),
  "3m": t("Last 3 months"),
  "6m": t("Last 6 months"),
  year: t("This year"),
  all: t("All time"),
  custom: t("Custom range"),
};

export function presetRange(preset: RangePreset, custom: DateRange = {}): DateRange {
  const now = new Date();
  const to = toISODate(now);
  switch (preset) {
    case "7d":
      return { from: toISODate(subDays(now, 6)), to };
    case "30d":
      return { from: toISODate(subDays(now, 29)), to };
    case "3m":
      return { from: toISODate(subMonths(now, 3)), to };
    case "6m":
      return { from: toISODate(subMonths(now, 6)), to };
    case "year":
      return { from: toISODate(startOfYear(now)), to: toISODate(endOfYear(now)) };
    case "custom":
      return custom;
    default:
      return {};
  }
}

export const inRange = (iso: string, { from, to }: DateRange) =>
  (!from || iso >= from) && (!to || iso <= to);

export const monthKey = (iso: string) => iso.slice(0, 7);

/** Every month between the first and last date, so charts show quiet months too. */
export function monthsBetween(first: string, last: string): string[] {
  if (first > last) return [];
  return eachMonthOfInterval({ start: parseISO(first), end: parseISO(last) }).map((date) =>
    format(date, "yyyy-MM"),
  );
}

export const monthLabel = (key: string, withYear = false) =>
  formatDate(parseISO(`${key}-01`), withYear ? "MMM yyyy" : "MMM yy");
