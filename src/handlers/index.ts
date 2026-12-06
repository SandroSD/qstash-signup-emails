import type { AppDeps } from "../types/deps.ts";
import type { Handlers } from "../types/http.ts";
import { createDebugOutboxHandler } from "./debug.ts";
import { healthHandler } from "./health.ts";
import { createSignupHandler } from "./signup.ts";
import { createWelcomeEmailHandler } from "./welcome-email.ts";
import { createWelcomeEmailFailedHandler } from "./welcome-email-failed.ts";

export function createHandlers(deps: AppDeps, options: { welcomeDelaySeconds: number }): Handlers {
  return {
    health: healthHandler,
    signup: createSignupHandler(deps, options),
    welcomeEmail: createWelcomeEmailHandler(deps),
    welcomeEmailFailed: createWelcomeEmailFailedHandler(deps),
    debugOutbox: createDebugOutboxHandler(deps),
  };
}
