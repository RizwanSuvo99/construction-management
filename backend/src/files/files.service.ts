import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { badRequest, gone } from "../common/app-error.js";
import type { Principal } from "../common/principal.js";
import { READERS, visibleBills } from "../common/readers.js";
import { FILE, toFile } from "../common/serialize.js";
import type { Env } from "../config.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService, type Tx } from "../prisma/prisma.service.js";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const DAY = 86_400_000;

/** The real type, read from the first bytes. The name and type a browser claims are not trusted. */
function sniff(data: Buffer): string | null {
  const starts = (...bytes: number[]) => bytes.every((byte, index) => data[index] === byte);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (data.subarray(0, 4).toString("latin1") === "GIF8") return "image/gif";
  if (data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (data.subarray(4, 8).toString("latin1") === "ftyp" && /^avi[fs]$/.test(data.subarray(8, 12).toString("latin1"))) return "image/avif";
  if (data.subarray(0, 1024).includes("%PDF-")) return "application/pdf";
  return null;
}

const OWNERS = {
  coverOf: { select: { id: true } },
  voucherOf: { select: { id: true } },
  investment: { select: { id: true, projectId: true } },
  document: { select: { id: true, projectId: true } },
  employee: { select: { id: true, projectId: true } },
  user: { select: { id: true } },
  settings: { select: { id: true } },
  expense: { select: { id: true } },
  progress: { select: { projectId: true } },
} satisfies Prisma.AttachmentSelect;
const UNOWNED = { coverOf: null, voucherOf: null, investment: null, document: null, employee: null, user: null, settings: null, landProjectId: null, expenseId: null, progressId: null } satisfies Prisma.AttachmentWhereInput;

/** The record a file is, or is about to be, attached to. */
export type Owner = { landProjectId: string } | { expenseId: string } | { progressId: string } | { [K in "coverOf" | "voucherOf" | "investment" | "document" | "employee" | "user"]?: { id: string } } | { settings: { id: number } };

@Injectable()
export class FilesService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("Files");
  private readonly folder: string;
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.folder = path.resolve(config.get("UPLOAD_DIR", { infer: true }));
  }

  async onModuleInit() {
    await mkdir(this.folder, { recursive: true });
    const sweep = () => void this.sweep().catch((error: unknown) => this.log.error(error));
    this.timer = setInterval(sweep, 6 * 3_600_000).unref();
    sweep();
  }
  onModuleDestroy = () => clearInterval(this.timer);

  /** Stores a file. It stays loose until a record is saved with its id. */
  async upload(me: Principal, file: { originalname: string; buffer: Buffer } | undefined) {
    if (!file?.buffer.length) throw badRequest("Choose a file");
    const mimeType = sniff(file.buffer);
    if (!mimeType) throw badRequest("{0} is not a supported file type.", file.originalname);
    const storageKey = randomUUID();
    await writeFile(path.join(this.folder, storageKey), file.buffer, { flag: "wx", mode: 0o600 });
    try {
      // Browsers send the name as UTF-8, which the multipart parser reads as Latin-1.
      const decoded = Buffer.from(file.originalname, "latin1").toString("utf8");
      const name = (decoded.includes("\uFFFD") ? file.originalname : decoded).replace(/[\p{Cc}/\\]/gu, "_").slice(-200);
      return toFile(await this.prisma.attachment.create({ data: { name, mimeType, size: file.buffer.length, storageKey, uploadedById: me.id }, select: FILE }));
    } catch (error) {
      await rm(path.join(this.folder, storageKey), { force: true });
      throw error;
    }
  }

  /** Opens a file for someone who may see the record it belongs to. */
  async open(me: Principal, id: string) {
    const file = await this.prisma.attachment.findUnique({ where: { id }, include: OWNERS });
    if (!file?.storageKey || !(await this.visible(me, file))) throw gone("file");
    const stream = createReadStream(path.join(this.folder, file.storageKey));
    await new Promise<void>((resolve, reject) => stream.once("open", () => resolve()).once("error", reject)).catch(() => {
      throw gone("file");
    });
    return { name: file.name, mimeType: file.mimeType, size: file.size, stream };
  }

  private async visible(me: Principal, file: Prisma.AttachmentGetPayload<{ include: typeof OWNERS }>): Promise<boolean> {
    if (file.settings || file.user) return true;
    if (file.coverOf || file.landProjectId) return me.sees(file.coverOf?.id ?? file.landProjectId) && me.canViewAny(READERS.projects);
    const bill = file.voucherOf ?? file.expense;
    if (bill) return (await this.prisma.expense.count({ where: { AND: [{ id: bill.id }, visibleBills(me)] } })) > 0;
    if (file.investment) return me.sees(file.investment.projectId) && me.canViewAny(READERS.investments);
    if (file.document) return me.sees(file.document.projectId) && me.can("documents", "view");
    if (file.progress) return me.sees(file.progress.projectId) && me.can("projects", "view");
    if (file.employee) return (!file.employee.projectId || me.sees(file.employee.projectId)) && me.can("workforce", "view");
    return file.uploadedById === me.id;
  }

  /** Accepts files the user has just uploaded, or that are already on this record. Anyone else's are refused. */
  async check(tx: Tx, me: Principal, ids: (string | undefined)[], owner: Owner) {
    const wanted = [...new Set(ids.filter((id) => id !== undefined))];
    if (!wanted.length) return;
    const allowed = await tx.attachment.count({ where: { id: { in: wanted }, OR: [{ ...UNOWNED, uploadedById: me.id }, owner as Prisma.AttachmentWhereInput] } });
    if (allowed !== wanted.length) throw badRequest("One of the files is no longer available. Attach it again.");
  }

  /** Makes `ids` the complete set of files on a record and returns the ones that were taken off. */
  async replaceMany(tx: Tx, me: Principal, ids: string[], owner: { landProjectId: string } | { expenseId: string } | { progressId: string }): Promise<string[]> {
    await this.check(tx, me, ids, owner);
    const removed = await tx.attachment.findMany({ where: { ...owner, id: { notIn: ids } }, select: { id: true } });
    const cleared = Object.fromEntries(Object.keys(owner).map((key) => [key, null]));
    await tx.attachment.updateMany({ where: { id: { in: removed.map((file) => file.id) } }, data: cleared });
    await tx.attachment.updateMany({ where: { id: { in: ids } }, data: owner });
    return removed.map((file) => file.id);
  }

  /** Deletes files that no record uses any more. Call after the transaction that let go of them. */
  async purge(ids: (string | null | undefined)[]) {
    const wanted = ids.filter((id) => !!id) as string[];
    if (wanted.length) await this.remove({ id: { in: wanted }, ...UNOWNED });
  }

  /** Deletes every unused file at once, whatever its age. */
  purgeAll = () => this.remove(UNOWNED);

  /** Clears files from forms that were opened but never saved. */
  private sweep = () => this.remove({ createdAt: { lt: new Date(Date.now() - DAY) }, ...UNOWNED });

  private async remove(where: Prisma.AttachmentWhereInput) {
    const files = await this.prisma.attachment.findMany({ where, select: { id: true, storageKey: true } });
    for (const file of files) {
      const { count } = await this.prisma.attachment.deleteMany({ where: { id: file.id, ...UNOWNED } });
      if (count && file.storageKey) await rm(path.join(this.folder, file.storageKey), { force: true });
    }
  }
}
