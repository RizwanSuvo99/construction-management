import { bn } from "./bn";

export type Locale = "en" | "bn";
export type TextValue = string | number | false | null | undefined;

const KEY = "nirman-ledger:language";

const stored = (): Locale => {
  if (typeof window === "undefined") return "en";
  try {
    return localStorage.getItem(KEY) === "bn" ? "bn" : "en";
  } catch {
    return "en";
  }
};

/**
 * Read once when the page loads. Changing the language reloads the page, so
 * labels built at module level (menus, form messages, columns) are always right.
 */
export const locale: Locale = stored();
export const isBangla = locale === "bn";

export function setLocale(next: Locale) {
  if (next === locale) return;
  localStorage.setItem(KEY, next);
  window.location.reload();
}

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Writes numerals the way the current language does. */
export const digits = (value: string | number): string => (isBangla ? String(value).replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)]) : String(value));

/** Lets a search typed with Bangla numerals find amounts and numbers. */
export const latinDigits = (value: string) => value.replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)));

const show = (value: TextValue) => (typeof value === "number" || (value && /^[\d.,]+$/.test(value)) ? digits(value) : value || "");

/**
 * Translates interface text. The English sentence is the key; `{0}`, `{1}` are
 * filled in order. Text without a translation, such as a name someone typed, comes back unchanged.
 */
export function t(text: string, ...values: TextValue[]): string {
  const sentence = (isBangla && bn[text]) || text;
  return values.length ? sentence.replace(/\{(\d)\}/g, (_, index) => show(values[Number(index)])) : sentence;
}
