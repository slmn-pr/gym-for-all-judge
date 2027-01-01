import express, { type Express } from "express";
import { ExpressAdapter } from "@nestjs/platform-express";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../apps/api/src/app.module";

let serverPromise: Promise<Express> | undefined;

async function createServer(): Promise<Express> {
  const expressApp = express();
  const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp));

  app.setGlobalPrefix("api");
  app.enableCors({
    origin: true,
    credentials: true,
  });
  await app.init();

  return expressApp;
}

function getServer(): Promise<Express> {
  serverPromise ??= createServer();
  return serverPromise;
}

export default async function handler(request: unknown, response: unknown): Promise<void> {
  try {
    const server = await getServer();
    const expressHandler = server as unknown as (
      request: unknown,
      response: unknown,
    ) => void;
    expressHandler(request, response);
  } catch (error) {
    console.error("Vercel API initialization failed", error);
    const httpResponse = response as {
      status: (code: number) => { json: (body: unknown) => void };
    };
    httpResponse.status(500).json({
      statusCode: 500,
      message: "API initialization failed",
    });
  }
}
