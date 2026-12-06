import express, { type Express } from "express";
import type { AppDeps } from "./deps.ts";
import { createHandlers } from "./handlers/index.ts";
import { createErrorHandler, notFoundHandler } from "./http/error-handler.ts";
import { mountRoutes } from "./http/mount.ts";

export function createApp(deps: AppDeps, options: { welcomeDelaySeconds: number }): Express {
  const app = express();
  app.disable("x-powered-by");
  mountRoutes(app, createHandlers(deps, options), deps);
  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));
  return app;
}
