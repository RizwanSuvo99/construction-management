import { format, isValid, parseISO } from "date-fns";
import type { ProjectLocation, Settings } from "@/types";

export interface Formatters {
  money: (value: number) => string;
  /** Lakh and crore shorthand, e.g. ৳2.45 Cr. */
  compact: (value: number) => string;
  number: (value: number, decimals?: number) => string;
  date: (value?: string) => string;
  dateTime: (value?: string) => string;
}

export function createFormatters(settings: Settings): Formatters {
  const { symbol, grouping, decimals } = settings.currency;
  const locale = grouping === "lakh" ? "en-IN" : "en-US";
  const sign = (value: number) => (value < 0 ? "−" : "");
  const amount = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const scaled = (value: number, size: number, suffix: string) => {
    const short = value / size;
    const digits = short >= 100 ? 0 : short >= 10 ? 1 : 2;
    return `${Number(short.toFixed(digits))} ${suffix}`;
  };

  const dateWith = (value: string | undefined, pattern: string) => {
    if (!value) return "Not set";
    const parsed = parseISO(value);
    return isValid(parsed) ? format(parsed, pattern) : "Not set";
  };

  return {
    money: (value) => `${sign(value)}${symbol}${amount.format(Math.abs(value))}`,
    compact: (value) => {
      const abs = Math.abs(value);
      let text: string;
      if (grouping === "lakh") {
        if (abs >= 1e7) text = scaled(abs, 1e7, "Cr");
        else if (abs >= 1e5) text = scaled(abs, 1e5, "L");
        else text = amount.format(abs);
      } else if (abs >= 1e6) text = scaled(abs, 1e6, "M");
      else if (abs >= 1e4) text = scaled(abs, 1e3, "K");
      else text = amount.format(abs);
      return `${sign(value)}${symbol}${text}`;
    },
    number: (value, max = 2) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(value),
    date: (value) => dateWith(value, settings.dateFormat),
    dateTime: (value) => dateWith(value, `${settings.dateFormat}, h:mm a`),
  };
}

export const percent = (value: number) => `${Math.round(value)}%`;

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const initials = (name: string) =>
  name
    .replace(/^(Md\.|Engr\.|Mst\.)\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

export const shortLocation = (location: ProjectLocation) =>
  location.upazila && location.upazila !== location.district
    ? `${location.upazila}, ${location.district}`
    : location.district;
