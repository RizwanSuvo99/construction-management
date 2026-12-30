import { plainToInstance, Transform, Type } from "class-transformer";
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsString, Matches, Max, Min, MinLength, validateSync } from "class-validator";

const Flag = (fallback: boolean) => Transform(({ value }) => (value === undefined || value === "" ? fallback : value === "true" || value === true));

/** Every setting the API reads. The app refuses to start when one is missing or wrong. */
export class Env {
  @IsIn(["development", "production", "test"]) NODE_ENV: string = "development";
  @Type(() => Number) @IsInt() PORT: number = 4000;
  @IsString() HOST: string = "127.0.0.1";
  @Matches(/^postgres(ql)?:\/\//, { message: "DATABASE_URL must be a postgresql:// address" }) DATABASE_URL: string;
  @MinLength(32, { message: "JWT_SECRET must be at least 32 characters. Run `npm run setup` to create one." }) JWT_SECRET: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(120) ACCESS_TOKEN_MINUTES: number = 15;
  @Type(() => Number) @IsInt() @Min(1) @Max(90) REFRESH_TOKEN_DAYS: number = 14;
  @Type(() => Number) @IsInt() @Min(1) @Max(336) PASSWORD_LINK_HOURS: number = 72;
  @IsString() APP_URL: string = "http://localhost:3000";
  @IsString() CORS_ORIGINS: string = "";
  @Flag(false) @IsBoolean() COOKIE_SECURE: boolean = false;
  @IsString() @IsNotEmpty() APP_TIMEZONE: string = "Asia/Dhaka";
  @IsString() @IsNotEmpty() UPLOAD_DIR: string = "uploads";
  @Flag(false) @IsBoolean() ALLOW_SAMPLE_RESET: boolean = false;
}

export function readEnv(raw: Record<string, unknown>): Env {
  const env = plainToInstance(Env, raw, { exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length) {
    throw new Error(`Check backend/.env:\n${errors.flatMap((error) => Object.values(error.constraints ?? {})).map((line) => `  - ${line}`).join("\n")}`);
  }
  return env;
}
