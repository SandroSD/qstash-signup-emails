import type { BodyOf, RouteName, Routes } from "./routes.ts";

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
