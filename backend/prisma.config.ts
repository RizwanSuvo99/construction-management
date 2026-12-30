import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  // `prisma generate` runs without a database, so a missing address is only an error when one is needed.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
