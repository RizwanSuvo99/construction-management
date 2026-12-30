import { z } from "zod";
import { t } from "@/i18n";
import type { Attachment, PaymentMethod } from "@/types";

/** Shared building blocks, so the same rule reads the same everywhere. */
export const required = (message: string) => z.string().trim().min(1, message);
const decimals = (value: number, places: number) => Number(value.toFixed(places)) === value;
const amount = (message: string, places: number) =>
  z
    .number({ error: message })
    .max(99_999_999_999, t("This number is too large"))
    .refine((value) => decimals(value, places), places === 2 ? t("Use at most 2 decimals") : t("Use at most 3 decimals"));
export const positive = (message: string) => amount(message, 2).positive(message);
export const nonNegative = (message = t("Enter 0 or more")) => amount(message, 2).min(0, message);
/** Weights, volumes and areas may have one decimal more than money. */
export const quantity = (message: string) => amount(message, 3).positive(message);
export const isoDate = (message = t("Choose a date")) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message);
export const phone = z
  .string()
  .trim()
  .regex(/^(?:\+?88)?0\d[\d-]{7,11}$/, t("Enter a Bangladeshi number, e.g. 01711-000000"));
export const optionalEmail = z.union([z.literal(""), z.email(t("Enter a valid email address"))]);
export const files = z.custom<Attachment[]>((value) => Array.isArray(value));
export const method = z.custom<PaymentMethod>((value) => typeof value === "string" && value !== "", t("Choose a payment method"));

export const stockLevel = amount(t("Enter 0 or more"), 3).min(0, t("Enter 0 or more"));
export const newPassword = z.string().min(10, t("Use at least 10 characters")).max(200, t("Use at most 200 characters"));
/** For `refine` on a form with `password` and `repeat`. */
export const passwordsDiffer = { path: ["repeat"], message: t("The two passwords are different") };

/** Reads "" as "not given". */
export const orUndefined = (value: string | undefined) => value?.trim() || undefined;
