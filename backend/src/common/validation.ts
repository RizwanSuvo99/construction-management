import { applyDecorators } from "@nestjs/common";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Expose, Transform, Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from "class-validator";

/** Field rules shared by every request body, so the same kind of value is checked the same way everywhere. */

const trim = Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value));
// PostgreSQL text cannot hold a NUL character.
const printable = Matches(/^[^\0]*$/, { message: "$property contains a character that cannot be stored" });

/** Text that must not be empty. */
export const Text = (max = 200) => applyDecorators(ApiProperty({ maxLength: max }), trim, IsString(), printable, MinLength(1), MaxLength(max));
// Expose makes the transform run when the field is missing altogether.
/** Text that may be left empty; stored as "". */
export const OptionalText = (max = 200) => applyDecorators(ApiPropertyOptional({ maxLength: max }), Expose(), Transform(({ value }: { value: unknown }) => (value === undefined || value === null ? "" : typeof value === "string" ? value.trim() : value)), IsString(), printable, MaxLength(max));

export const Id = () => Text(80);
const blank = (value: unknown) => value === undefined || value === null || value === "";
export const OptionalId = () => applyDecorators(ApiPropertyOptional(), Transform(({ value }: { value: unknown }) => (blank(value) ? undefined : value)), IsOptional(), IsString(), printable, MaxLength(80));
export const Ids = (max = 50) => applyDecorators(ApiPropertyOptional({ type: [String] }), Expose(), Transform(({ value }: { value: unknown }) => value ?? []), IsArray(), ArrayMaxSize(max), IsString({ each: true }), MaxLength(80, { each: true }));

export const OneOf = (values: readonly string[]) => applyDecorators(ApiProperty({ enum: values }), IsIn(values));
export const OptionalOneOf = (values: readonly string[]) => applyDecorators(ApiPropertyOptional({ enum: values }), IsOptional(), IsIn(values));

/* Both the shape and the calendar are checked: 2026-02-31 is refused. */
const realDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const dateValue = Transform(({ value }: { value: unknown }) => (blank(value) ? undefined : realDate(value) ? value : "not a date"));
const IsoDay = () => applyDecorators(dateValue, Matches(/^(19|20|21)\d{2}-\d{2}-\d{2}$/, { message: "$property must be a real date written yyyy-MM-dd" }));
export const Day = () => applyDecorators(ApiProperty({ example: "2026-12-30" }), IsoDay());
export const OptionalDay = () => applyDecorators(ApiPropertyOptional({ example: "2026-12-30" }), IsOptional(), IsoDay());

const MONEY_LIMIT = 99_999_999_999;
/** Taka, with at most two decimals. */
export const Money = (min = 0) => applyDecorators(ApiProperty({ minimum: min }), IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }), Min(min), Max(MONEY_LIMIT));
export const Quantity = (min = 0.001) => applyDecorators(ApiProperty({ minimum: min }), IsNumber({ maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false }), Min(min), Max(MONEY_LIMIT));
export const Percent = () => applyDecorators(ApiProperty({ minimum: 0, maximum: 100 }), IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(100));
export const Whole = (min: number, max: number) => applyDecorators(ApiProperty({ minimum: min, maximum: max }), IsInt(), Min(min), Max(max));
export const OptionalNumber = (min: number, max: number) => applyDecorators(ApiPropertyOptional({ minimum: min, maximum: max }), IsOptional(), IsNumber(), Min(min), Max(max));
export const Bool = () => applyDecorators(ApiProperty(), IsBoolean());

// ASCII only: other letters change case differently here and in PostgreSQL, so one account could be addressed in several ways.
const EMAIL = /^[!-?A-~]+@[!-?A-~]+\.[!-?A-~]+$/;
export const Email = () => applyDecorators(ApiProperty({ format: "email" }), trim, IsString(), MaxLength(200), Matches(EMAIL, { message: "$property must be an email address" }));
export const OptionalEmail = () => applyDecorators(OptionalText(200), ValidateIf((_, value) => value !== ""), Matches(EMAIL, { message: "$property must be an email address" }));
/** The same pattern the forms use. */
export const Phone = () => applyDecorators(ApiProperty({ example: "01711-000000" }), trim, Matches(/^(?:\+?88)?0\d[\d-]{7,11}$/, { message: "$property must be a Bangladeshi number" }));

/** true or false in a query string. */
export const QueryBool = () => applyDecorators(ApiPropertyOptional({ type: Boolean }), IsOptional(), Transform(({ value }: { value: unknown }) => (value === "true" || value === true ? true : value === "false" || value === false ? false : value)), IsBoolean());
export { Type };
