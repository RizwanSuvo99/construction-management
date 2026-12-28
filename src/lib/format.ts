import { format, isValid, parseISO } from "date-fns";
import { bn } from "date-fns/locale/bn";
import { digits, isBangla, t } from "@/i18n";
import type { ProjectLocation, Settings } from "@/types";

/** date-fns formatting in the current language. */
export const formatDate = (date: Date, pattern: string) => digits(format(date, pattern, isBangla ? { locale: bn } : undefined));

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
    const places = short >= 100 ? 0 : short >= 10 ? 1 : 2;
    return `${Number(short.toFixed(places))} ${suffix}`;
  };

  const dateWith = (value: string | undefined, pattern: string) => {
    if (!value) return t("Not set");
    const parsed = parseISO(value);
    return isValid(parsed) ? formatDate(parsed, pattern) : t("Not set");
  };

  return {
    money: (value) => digits(`${sign(value)}${symbol}${amount.format(Math.abs(value))}`),
    compact: (value) => {
      const abs = Math.abs(value);
      let text: string;
      if (grouping === "lakh") {
        if (abs >= 1e7) text = scaled(abs, 1e7, t("Cr"));
        else if (abs >= 1e5) text = scaled(abs, 1e5, t("L"));
        else text = amount.format(abs);
      } else if (abs >= 1e6) text = scaled(abs, 1e6, t("M"));
      else if (abs >= 1e4) text = scaled(abs, 1e3, t("K"));
      else text = amount.format(abs);
      return digits(`${sign(value)}${symbol}${text}`);
    },
    number: (value, max = 2) => digits(new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(value)),
    date: (value) => dateWith(value, settings.dateFormat),
    dateTime: (value) => dateWith(value, `${settings.dateFormat}, h:mm a`),
  };
}

export const percent = (value: number) => digits(`${Math.round(value)}%`);

export const plural = (count: number, one: string, many = `${one}s`) =>
  isBangla ? t(`{0} ${one}`, count) : `${count} ${count === 1 ? one : many}`;

/** A measurement unit as it reads after a quantity. */
export const unitName = (unit: string | undefined) => (unit ? t(unit).toLowerCase() : "");

export function fileSize(bytes: number): string {
  if (bytes < 1024) return digits(`${bytes} B`);
  if (bytes < 1024 * 1024) return digits(`${Math.round(bytes / 1024)} KB`);
  return digits(`${(bytes / 1024 / 1024).toFixed(1)} MB`);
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
    ? `${t(location.upazila)}, ${t(location.district)}`
    : t(location.district);
