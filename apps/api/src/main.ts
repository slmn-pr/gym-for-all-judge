import { NestFactory } from "@nestjs/core";
import { Catch, ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { AppModule } from "./app.module";
import { ZodError } from "zod";

@Catch(ZodError)
class ZodValidationFilter implements ExceptionFilter {
  catch(_exception: ZodError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<{
      status: (code: number) => { json: (body: unknown) => void };
    }>();
    response.status(400).json({
      statusCode: 400,
      message: "Invalid request data",
      error: "Bad Request",
    });
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configuredOrigin = process.env.PUBLIC_API_ORIGIN;
  if (configuredOrigin) {
    const originUrl = configuredOrigin.includes("://")
      ? configuredOrigin
      : `https://${configuredOrigin}`;
    app.enableCors({
      origin: new URL(originUrl).origin,
      credentials: true,
    });
  }
  app.enableShutdownHooks();
  app.useGlobalFilters(new ZodValidationFilter());
  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3000);
}

void bootstrap();
