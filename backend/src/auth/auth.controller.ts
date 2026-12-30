import { Body, Controller, Get, HttpCode, Post, Put, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { MaxLength, MinLength, IsString } from "class-validator";
import type { CookieOptions, Request, Response } from "express";
import { AllowWhileViewing, LimitByAccount, Me, Public } from "../common/http.js";
import type { Principal } from "../common/principal.js";
import { Email, OptionalId, Phone, Text } from "../common/validation.js";
import type { Env } from "../config.js";
import { UsersService } from "../users/users.service.js";
import { AuthService, type Tokens } from "./auth.service.js";
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_PATH } from "./tokens.js";

const NewPassword = (): PropertyDecorator => (target, key) => {
  IsString()(target, key as string);
  MinLength(10)(target, key as string);
  MaxLength(200)(target, key as string);
};

export class LoginBody {
  @Email() email: string;
  @IsString() @MinLength(1) @MaxLength(200) password: string;
}
export class ChangePasswordBody {
  @IsString() @MaxLength(200) currentPassword: string;
  @NewPassword() newPassword: string;
}
/** The secret is sent in the body, so it never ends up in address logs. */
export class PasswordLinkBody {
  @Text(100) token: string;
}
export class SetPasswordBody {
  @Text(100) token: string;
  @NewPassword() password: string;
}
export class ViewAsBody {
  /** Leave out to go back to your own account. */
  @OptionalId() userId?: string;
}
export class ProfileBody {
  @Text() name: string;
  @Email() email: string;
  @Phone() phone: string;
  @OptionalId() photoId?: string;
}

/** For one address, on top of the limit for each account. */
const STRICT = { default: { limit: 5, ttl: 60_000 } };

@ApiTags("Sign-in")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private send(response: Response, tokens: Tokens) {
    const base: CookieOptions = { httpOnly: true, sameSite: "strict", secure: this.config.get("COOKIE_SECURE", { infer: true }) };
    const accessTokenMinutes = this.config.get("ACCESS_TOKEN_MINUTES", { infer: true });
    response.cookie(ACCESS_COOKIE, tokens.access, { ...base, path: "/", maxAge: accessTokenMinutes * 60_000 });
    if (tokens.refresh) response.cookie(REFRESH_COOKIE, tokens.refresh, { ...base, path: REFRESH_PATH, maxAge: this.config.get("REFRESH_TOKEN_DAYS", { infer: true }) * 86_400_000 });
    return { accessToken: tokens.access, expiresInSeconds: accessTokenMinutes * 60 };
  }
  private secret = (request: Request) => (request.cookies as Record<string, string | undefined>)[REFRESH_COOKIE];

  @ApiOperation({ summary: "Sign in. Sets httpOnly cookies and returns the access token for API clients." })
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @LimitByAccount()
  @HttpCode(200)
  @Post("login")
  async login(@Body() body: LoginBody, @Res({ passthrough: true }) response: Response) {
    return this.send(response, await this.auth.login(body.email, body.password));
  }

  @ApiOperation({ summary: "Swap the refresh cookie for new tokens" })
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post("refresh")
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.send(response, await this.auth.refresh(this.secret(request)));
  }

  @ApiOperation({ summary: "End this session" })
  @Public()
  @HttpCode(204)
  @Post("logout")
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(this.secret(request));
    response.clearCookie(ACCESS_COOKIE, { path: "/" });
    response.clearCookie(REFRESH_COOKIE, { path: REFRESH_PATH });
  }

  @ApiOperation({ summary: "Whose password a one-time link is for. Does not use the link up." })
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(200)
  @Post("password-link")
  describeLink(@Body() body: PasswordLinkBody) {
    return this.auth.describeLink(body.token);
  }

  @ApiOperation({ summary: "Set a password from a one-time link and sign in" })
  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post("set-password")
  async setPassword(@Body() body: SetPasswordBody, @Res({ passthrough: true }) response: Response) {
    return this.send(response, await this.auth.setPassword(body.token, body.password));
  }

  @ApiOperation({ summary: "Change your own password. Other browsers are signed out." })
  @Throttle(STRICT)
  @HttpCode(204)
  @Post("change-password")
  changePassword(@Me() me: Principal, @Body() body: ChangePasswordBody) {
    return this.auth.changePassword(me, body.currentPassword, body.newPassword);
  }

  @ApiOperation({ summary: "The signed-in user" })
  @Get("me")
  me(@Me() me: Principal) {
    return this.users.profile(me);
  }

  @ApiOperation({ summary: "Edit your own details" })
  @Put("me")
  updateMe(@Me() me: Principal, @Body() body: ProfileBody) {
    return this.users.updateProfile(me, body);
  }

  @ApiOperation({ summary: "Super Admin only: see the app as another user, read-only" })
  @AllowWhileViewing()
  @HttpCode(204)
  @Post("view-as")
  viewAs(@Me() me: Principal, @Body() body: ViewAsBody) {
    return this.auth.viewAs(me, body.userId);
  }
}
