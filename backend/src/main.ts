import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import compression from "compression";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module.js";
import type { Env } from "./config.js";

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const config = app.get<ConfigService<Env, true>>(ConfigService);

app.setGlobalPrefix("api/v1");
// The web app on this computer passes requests on and says who they came from.
app.set("trust proxy", "loopback");
app.use(helmet());
app.use(compression());
app.use(cookieParser());
app.useBodyParser("json", { limit: "1mb" });
app.enableCors({
  origin: config
    .get("CORS_ORIGINS", { infer: true })
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  credentials: true,
});
app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
app.enableShutdownHooks();

const docs = new DocumentBuilder()
  .setTitle("Nirman Ledger API")
  .setDescription("Sign in with POST /auth/login, then paste the access token under Authorize. In the browser the app itself uses httpOnly cookies.")
  .setVersion("1")
  .addBearerAuth()
  .addSecurityRequirements("bearer")
  .build();
SwaggerModule.setup("api/docs", app, () => SwaggerModule.createDocument(app, docs));

await app.listen(config.get("PORT", { infer: true }), config.get("HOST", { infer: true }));
