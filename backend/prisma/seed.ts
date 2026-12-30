import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import argon2 from "argon2";
import { SUPER_ADMIN_ROLE } from "../src/common/words.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { createSampleBooks } from "../src/sample/books.js";
import { insertBooks, insertCategories, insertRoles, sampleTime, writeSettings } from "../src/sample/insert.js";

/**
 * Prepares a new database. Safe to run again: books that already exist are left
 * alone, and only missing default roles or a missing administrator are added.
 */
const env = process.env;
const withSample = env.SEED_SAMPLE_DATA !== "false";
const adminEmail = env.ADMIN_EMAIL || "anwarul@nirmanledger.example";
const adminName = env.ADMIN_NAME || "Administrator";
const password = env.SEED_PASSWORD || `Nirman-${randomBytes(6).toString("base64url")}`;
if (password.length < 10) throw new Error("SEED_PASSWORD must be at least 10 characters.");
const today = new Intl.DateTimeFormat("en-CA", { timeZone: env.APP_TIMEZONE || "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
const books = createSampleBooks(today);

try {
  const passwordHash = await argon2.hash(password);
  const done = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('seed', 0))`;
      const fresh = !(await tx.settings.count());
      const added: string[] = [];
      await insertRoles(tx, books.roles);

      if (fresh && withSample) {
        for (const { projectIds: _, photo: __, lastActiveAt, ...user } of books.users) {
          const admin = user.id === "usr-01";
          await tx.user.create({ data: { ...user, ...(admin && { name: adminName, email: adminEmail }), passwordHash, lastActiveAt: lastActiveAt ? sampleTime(lastActiveAt) : null } });
          added.push(admin ? adminEmail : user.email);
        }
      } else if (!(await tx.user.count({ where: { roleId: SUPER_ADMIN_ROLE, active: true, deletedAt: null } }))) {
        await tx.user.create({ data: { name: adminName, email: adminEmail, phone: "01700-000000", roleId: SUPER_ADMIN_ROLE, allProjects: true, passwordHash } });
        added.push(adminEmail);
      }

      if (fresh) {
        await writeSettings(tx, books.settings);
        if (withSample) {
          await insertBooks(tx, books, "usr-01");
          await tx.userProject.createMany({ data: books.users.flatMap((user) => user.projectIds.map((projectId) => ({ userId: user.id, projectId }))) });
        } else {
          await insertCategories(tx, books.categories);
        }
      }
      return { fresh, added };
    },
    { timeout: 120_000 },
  );

  console.log(done.fresh ? `Database ready${withSample ? " with the sample books" : ", with empty books"}.` : "The database already has books, so they were left as they are.");
  if (done.added.length) {
    console.log(`Accounts created: ${done.added.join(", ")}`);
    console.log(env.SEED_PASSWORD ? "They sign in with the SEED_PASSWORD from backend/.env." : `They sign in with this password: ${password}`);
  }
} finally {
  await prisma.$disconnect();
}
