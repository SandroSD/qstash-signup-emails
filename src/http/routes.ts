import { failureCallbackSchema } from "../schemas/failure-callback.ts";
import { signupRequestSchema } from "../schemas/signup.ts";
import { welcomeEmailJobSchema } from "../schemas/welcome-email-job.ts";
import type { RouteDefinition } from "../types/http.ts";

/**
 * The single place that lists every endpoint: its method, its path and the schema of its body.
 * Handlers receive the already validated body, typed from the schema.
 */
export const routes = {
  health: { method: "get", path: "/health", kind: "plain" },
  signup: { method: "post", path: "/signup", kind: "json", body: signupRequestSchema },
  welcomeEmail: {
    method: "post",
    path: "/jobs/welcome-email",
    kind: "qstash",
    body: welcomeEmailJobSchema,
  },
  welcomeEmailFailed: {
    method: "post",
    path: "/jobs/welcome-email/failed",
    kind: "qstash",
    body: failureCallbackSchema,
  },
  debugOutbox: { method: "get", path: "/debug/outbox", kind: "plain", debugOnly: true },
} as const satisfies Record<string, RouteDefinition>;

/** Full public URL of a route: the one QStash signs and the one the Receiver verifies against. */
export function routeUrl(publicBaseUrl: string, route: { readonly path: string }): string {
  return `${publicBaseUrl}${route.path}`;
}
