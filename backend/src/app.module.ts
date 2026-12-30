import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { ActivityModule } from "./activity/activity.module.js";
import { CategoriesModule } from "./categories/categories.module.js";
import { Clock } from "./common/dates.js";
import { ErrorFilter } from "./common/error.filter.js";
import { ResponseInterceptor } from "./common/http.js";
import { LIMITS, ThrottleGuard } from "./common/throttle.guard.js";
import { readEnv } from "./config.js";
import { DashboardModule } from "./dashboard/dashboard.module.js";
import { DocumentsModule } from "./documents/documents.module.js";
import { ExpensesModule } from "./expenses/expenses.module.js";
import { FilesModule } from "./files/files.module.js";
import { FinanceModule } from "./finance/finance.module.js";
import { HealthController } from "./health.controller.js";
import { MaterialsModule } from "./materials/materials.module.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { ProjectsModule } from "./projects/projects.module.js";
import { ReportsModule } from "./reports/reports.module.js";
import { SearchModule } from "./search/search.module.js";
import { SettingsModule } from "./settings/settings.module.js";
import { SuppliersModule } from "./suppliers/suppliers.module.js";
import { UsersModule } from "./users/users.module.js";
import { WorkforceModule } from "./workforce/workforce.module.js";
import { WorkspaceModule } from "./workspace/workspace.module.js";

/** Used by every feature: the database and the company's calendar. */
@Global()
@Module({ providers: [PrismaService, Clock], exports: [PrismaService, Clock] })
class CoreModule {}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: readEnv }),
    ThrottlerModule.forRoot(LIMITS),
    CoreModule,
    ActivityModule,
    FilesModule,
    // Before the features, because its guard signs people in for all of them.
    UsersModule,
    ProjectsModule,
    CategoriesModule,
    ExpensesModule,
    FinanceModule,
    MaterialsModule,
    SuppliersModule,
    WorkforceModule,
    DocumentsModule,
    DashboardModule,
    ReportsModule,
    SearchModule,
    SettingsModule,
    WorkspaceModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottleGuard },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
