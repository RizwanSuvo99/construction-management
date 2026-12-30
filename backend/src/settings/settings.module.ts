import { Body, Controller, Get, HttpCode, Injectable, Module, Patch, Post } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsObject, IsOptional, IsString, MaxLength, MinLength, registerDecorator, ValidateNested } from "class-validator";
import { ActivityService } from "../activity/activity.service.js";
import { badRequest, conflict, forbidden } from "../common/app-error.js";
import { Clock } from "../common/dates.js";
import { Can, Me } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { SETTINGS, toSettings } from "../common/serialize.js";
import { Bool, Ids, OneOf, OptionalEmail, OptionalId, OptionalText, Text, Whole } from "../common/validation.js";
import { ALERT_KINDS, DATE_FORMATS, LAND_UNITS } from "../common/words.js";
import type { Env } from "../config.js";
import { FilesService } from "../files/files.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { PrismaService, type Tx } from "../prisma/prisma.service.js";
import { clearBooks, insertBooks, writeSettings } from "../sample/insert.js";
import { createSampleBooks } from "../sample/books.js";

export class CompanyBody {
  @Text() name: string;
  @OptionalText() tagline: string;
  @OptionalText(60) phone: string;
  @OptionalEmail() email: string;
  @OptionalText(500) address: string;
  @OptionalText() registration: string;
  @OptionalId() logoId?: string;
}
export class CurrencyBody {
  @Text(10) code: string;
  @Text(10) symbol: string;
  @OneOf(["lakh", "international"]) grouping: string;
  @IsIn([0, 2]) decimals: number;
}
export class AlertsBody {
  @Bool() "payment-due": boolean;
  @Bool() "payment-overdue": boolean;
  @Bool() budget: boolean;
  @Bool() "low-stock": boolean;
  @Bool() deadline: boolean;
  @Bool() progress: boolean;
}
export class NotificationsBody {
  @IsObject() @ValidateNested() @Type(() => AlertsBody) enabled: AlertsBody;
  @Whole(10, 100) budgetThreshold: number;
  @Whole(1, 90) dueWithinDays: number;
  @Whole(1, 365) deadlineWithinDays: number;
}

const Names = (min = 1, max = 200): PropertyDecorator => (target, key) => {
  for (const rule of [IsOptional(), IsArray(), ArrayMinSize(min), ArrayMaxSize(max), ArrayUnique((name: unknown) => String(name).toLowerCase()), IsString({ each: true }), MinLength(1, { each: true }), MaxLength(60, { each: true })]) rule(target, key);
};

/** { district: [upazila, …] } */
const isPlaceList = (value: unknown) =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length <= 100 &&
  Object.entries(value).every(([district, names]) => district.length <= 60 && Array.isArray(names) && names.length <= 200 && names.every((name) => typeof name === "string" && name.trim() !== "" && name.length <= 60));
const PlaceList = (): PropertyDecorator => (target, key) =>
  registerDecorator({ name: "placeList", target: target.constructor, propertyName: key as string, options: { message: "$property must list upazila names for each district" }, validator: { validate: isPlaceList } });

export class SettingsBody {
  @IsOptional() @IsObject() @ValidateNested() @Type(() => CompanyBody) company?: CompanyBody;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => CurrencyBody) currency?: CurrencyBody;
  @IsOptional() @IsIn(DATE_FORMATS) dateFormat?: string;
  @IsOptional() @IsIn(LAND_UNITS) landUnit?: string;
  @Names() units?: string[];
  @Names() projectTypes?: string[];
  @Names(1, 8) divisions?: string[];
  @IsOptional() @PlaceList() customUpazilas?: Record<string, string[]>;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => NotificationsBody) notifications?: NotificationsBody;
}
export class ReadBody {
  @Ids(1000) ids: string[];
}

/** How each part of the settings is named in the activity log. */
const LABELS: Record<keyof SettingsBody, string> = {
  company: "Company profile",
  currency: "Currency and formats",
  dateFormat: "Currency and formats",
  landUnit: "Currency and formats",
  units: "Measurement units",
  projectTypes: "Project types",
  divisions: "Divisions",
  customUpazilas: "Locations",
  notifications: "Notification preferences",
};

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly files: FilesService,
    private readonly config: ConfigService<Env, true>,
    private readonly clock: Clock,
  ) {}

  /** Every screen needs the company name and formats, so reading them needs no permission. */
  async find() {
    return toSettings(await this.prisma.settings.findUniqueOrThrow({ where: { id: 1 }, include: SETTINGS }));
  }

  async update(me: Principal, body: SettingsBody) {
    const changed = (Object.keys(LABELS) as (keyof SettingsBody)[]).filter((key) => body[key] !== undefined);
    if (!changed.length) throw badRequest("There is nothing to change.");
    const { row, oldLogo } = await this.prisma.$transaction(async (tx) => {
      const [before] = await tx.$queryRaw<{ logoId: string | null; units: string[]; projectTypes: string[]; customUpazilas: Record<string, string[]> }[]>`SELECT "logoId", "units", "projectTypes", "customUpazilas" FROM "Settings" WHERE "id" = 1 FOR UPDATE`;
      await this.assertNotInUse(tx, before, body);
      const { company, currency, notifications, customUpazilas, ...plain } = body;
      const data: Prisma.SettingsUncheckedUpdateInput = { ...plain };
      if (company) {
        await this.files.check(tx, me, [company.logoId], { settings: { id: 1 } });
        Object.assign(data, { companyName: company.name, companyTagline: company.tagline, companyPhone: company.phone, companyEmail: company.email, companyAddress: company.address, companyRegistration: company.registration, logoId: company.logoId ?? null });
      }
      if (currency) Object.assign(data, { currencyCode: currency.code, currencySymbol: currency.symbol, currencyGrouping: currency.grouping, currencyDecimals: currency.decimals });
      if (notifications) {
        const alertsEnabled = Object.fromEntries(ALERT_KINDS.map((kind) => [kind, notifications.enabled[kind]]));
        Object.assign(data, { alertsEnabled, budgetThreshold: notifications.budgetThreshold, dueWithinDays: notifications.dueWithinDays, deadlineWithinDays: notifications.deadlineWithinDays });
      }
      if (customUpazilas) data.customUpazilas = Object.fromEntries(Object.entries(customUpazilas).filter(([, names]) => names.length));
      const row = await tx.settings.update({ where: { id: 1 }, data, include: SETTINGS });
      for (const label of new Set(changed.map((key) => LABELS[key]))) await this.activity.log(tx, me, { action: "updated", module: "settings", record: label, description: `Changed ${label.toLowerCase()}` });
      return { row, oldLogo: before.logoId };
    });
    await this.files.purge([oldLogo]);
    return toSettings(row);
  }

  /** Names that records already use cannot be taken off the lists. */
  private async assertNotInUse(tx: Tx, before: { units: string[]; projectTypes: string[]; customUpazilas: Record<string, string[]> }, body: SettingsBody) {
    const refuse = (name: string | undefined) => {
      if (name) throw conflict("{0} is in use, so it cannot be removed.", name);
    };
    const units = body.units && before.units.filter((name) => !body.units?.includes(name));
    if (units?.length) refuse(((await tx.expense.findFirst({ where: { unit: { in: units } }, select: { unit: true } })) ?? (await tx.material.findFirst({ where: { unit: { in: units } }, select: { unit: true } })))?.unit);
    const types = body.projectTypes && before.projectTypes.filter((name) => !body.projectTypes?.includes(name));
    if (types?.length) refuse((await tx.project.findFirst({ where: { type: { in: types } }, select: { type: true } }))?.type);
    if (body.customUpazilas) {
      for (const [district, names] of Object.entries(before.customUpazilas)) {
        const removed = names.filter((name) => !body.customUpazilas?.[district]?.includes(name));
        if (removed.length) refuse((await tx.project.findFirst({ where: { district, upazila: { in: removed } }, select: { upazila: true } }))?.upazila);
      }
    }
  }

  async markRead(me: Principal, ids: string[]) {
    await this.prisma.notificationRead.createMany({ data: [...new Set(ids)].map((notificationId) => ({ userId: me.id, notificationId })), skipDuplicates: true });
  }

  /** Replaces the books with the sample records. People, passwords and roles stay as they are. */
  async restoreSample(me: Principal) {
    if (!this.config.get("ALLOW_SAMPLE_RESET", { infer: true })) throw forbidden("Restoring sample data is switched off on this server.");
    if (!me.allProjects) throw forbidden("Only someone with access to every project can do this.");
    await this.prisma.$transaction(
      async (tx) => {
        const access = await tx.userProject.findMany();
        const books = createSampleBooks(this.clock.today());
        await clearBooks(tx);
        await insertBooks(tx, books, me.id);
        await writeSettings(tx, books.settings);
        const projects = new Set(books.projects.map((project) => project.id));
        await tx.userProject.createMany({ data: access.filter((entry) => projects.has(entry.projectId)) });
        await this.activity.log(tx, me, { action: "restored", module: "settings", record: "Sample data", description: "Restored the sample data" });
      },
      { timeout: 60_000 },
    );
    await this.files.purgeAll();
  }
}

@ApiTags("Settings")
@Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get("settings")
  find() {
    return this.settings.find();
  }
  @ApiOperation({ summary: "Change any part of the settings. Parts left out stay as they are." })
  @Can("settings", "edit")
  @Patch("settings")
  update(@Me() me: Principal, @Body() body: SettingsBody) {
    return this.settings.update(me, body);
  }
  @ApiOperation({ summary: "Remember which alerts you have read" })
  @HttpCode(204)
  @Post("notifications/read")
  markRead(@Me() me: Principal, @Body() body: ReadBody) {
    return this.settings.markRead(me, body.ids);
  }
  @ApiOperation({ summary: "Delete all books and bring the sample records back. Only when ALLOW_SAMPLE_RESET is on." })
  @Can("settings", "delete")
  @HttpCode(204)
  @Post("settings/restore-sample")
  restoreSample(@Me() me: Principal) {
    return this.settings.restoreSample(me);
  }
}

@Module({ controllers: [SettingsController], providers: [SettingsService] })
export class SettingsModule {}
