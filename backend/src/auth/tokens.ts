import { createHash, randomBytes } from "node:crypto";

/** Random secret for the browser; only its hash is stored. */
export const newSecret = () => randomBytes(32).toString("base64url");
export const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex");

export const ACCESS_COOKIE = "nl_access";
export const REFRESH_COOKIE = "nl_refresh";
export const REFRESH_PATH = "/api/v1/auth";
