import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaPg } from "@prisma/adapter-pg";
import type { Env } from "../config.js";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";

export type Tx = Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    super({ adapter: new PrismaPg({ connectionString: config.get("DATABASE_URL", { infer: true }) }) });
  }
  onModuleInit = () => this.$connect();
  onModuleDestroy = () => this.$disconnect();
}

/** Makes requests that touch the same thing wait for each other until the transaction ends. */
export const lock = (tx: Tx, name: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${name}, 0))`;

/** Next human-readable number in a series, e.g. EXP-0101. Safe when two people save at once. */
export async function nextNumber(tx: Tx, series: string): Promise<string> {
  const { value } = await tx.counter.upsert({ where: { series }, create: { series, value: 1 }, update: { value: { increment: 1 } } });
  return `${series}-${String(value).padStart(4, "0")}`;
}
