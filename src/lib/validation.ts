import { z } from "zod";
import { t } from "@/i18n";
import type { Attachment, PaymentMethod } from "@/types";

/** Shared building blocks, so the same rule reads the same everywhere. */
export const required = (message: string) => z.string().trim().min(1, message);
export const positive = (message: string) => z.number({ error: message }).positive(message);
export const nonNegative = (message = t("Enter 0 or more")) => z.number({ error: message }).min(0, message);
export const isoDate = (message = t("Choose a date")) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message);
export const phone = z
  .string()
  .trim()
  .regex(/^(?:\+?88)?0\d[\d-]{7,11}$/, t("Enter a Bangladeshi number, e.g. 01711-000000"));
export const optionalEmail = z.union([z.literal(""), z.email(t("Enter a valid email address"))]);
export const files = z.custom<Attachment[]>((value) => Array.isArray(value));
export const method = z.custom<PaymentMethod>((value) => typeof value === "string" && value !== "", t("Choose a payment method"));

/** Reads "" as "not given". */
export const orUndefined = (value: string | undefined) => value?.trim() || undefined;
