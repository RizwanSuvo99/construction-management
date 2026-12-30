import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { AuthController } from "../auth/auth.controller.js";
import { AuthGuard } from "../auth/auth.guard.js";
import { AuthService } from "../auth/auth.service.js";
import { PrincipalService } from "../auth/principal.service.js";
import type { Env } from "../config.js";
import { UsersController } from "./users.controller.js";
import { UsersService } from "./users.service.js";

/** Accounts, roles and signing in. The guard here protects every route in the app. */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get("JWT_SECRET", { infer: true }),
        signOptions: { expiresIn: config.get("ACCESS_TOKEN_MINUTES", { infer: true }) * 60, algorithm: "HS256" },
        verifyOptions: { algorithms: ["HS256"] },
      }),
    }),
  ],
  controllers: [AuthController, UsersController],
  providers: [AuthService, PrincipalService, UsersService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class UsersModule {}
