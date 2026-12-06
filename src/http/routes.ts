import type { z } from "zod";
import {
  failureCallbackSchema,
  signupRequestSchema,
  welcomeEmailJobSchema,
} from "../domain/welcome-email.ts";

export type HttpMethod = "get" | "post";

interface BaseRoute {
  readonly method: HttpMethod;
  readonly path: string;
  /** Only mounted when DEBUG_ENDPOINTS is on. */
  readonly debugOnly?: true;
}

/** A route that reads no body. */
export interface PlainRoute extends BaseRoute {
  readonly kind: "plain";
}

/** A route called by clients: the JSON body is parsed and validated with the `body` schema (400 on failure). */
export interface JsonRoute<B extends z.ZodType = z.ZodType> extends BaseRoute {
  readonly kind: "json";
  readonly body: B;
}

/**
 * A route called by QStash: the Upstash-Signature header is verified against the raw body and the
 * published URL first (401 on failure), then the body is validated with the `body` schema. A body
 * that does not match answers 489, because QStash retrying the same bytes cannot fix it.
 */
export interface QStashRoute<B extends z.ZodType = z.ZodType> extends BaseRoute {
  readonly kind: "qstash";
  readonly body: B;
}

export type RouteDefinition = PlainRoute | JsonRoute | QStashRoute;

export type Routes = typeof routes;
export type RouteName = keyof Routes;

/** The type of the validated body a route's handler receives, taken from the route's zod schema. */
export type BodyOf<R> = R extends { readonly body: infer S extends z.ZodType }
  ? z.output<S>
  : undefined;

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
