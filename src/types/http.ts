import type { z } from "zod";
import type { routes } from "../http/routes.ts";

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

export interface HandlerContext<B> {
  /** The body, already parsed and validated with the route's zod schema. `undefined` on routes without a body. */
  readonly body: B;
  /** Reads a request header, case insensitive. */
  header(name: string): string | undefined;
}

export interface HandlerResult {
  readonly status: number;
  readonly body: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * A handler only decides what to answer. It returns a result or throws an AppError; reading the
 * request, validating it and writing the response all happen in mountRoutes.
 */
export type Handler<B> = (context: HandlerContext<B>) => HandlerResult | Promise<HandlerResult>;

/** One handler per route in the route table. Adding a route without a handler is a type error. */
export type Handlers = { [K in RouteName]: Handler<BodyOf<Routes[K]>> };
