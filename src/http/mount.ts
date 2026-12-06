import express, { type Express, type Request, type RequestHandler } from "express";
import type { z } from "zod";
import { ERROR_CODES, HEADERS, LOG_EVENTS, REQUEST_BODY_LIMIT } from "../constants.ts";
import type { AppDeps } from "../deps.ts";
import {
  InvalidJsonError,
  InvalidSignatureError,
  NonRetryableError,
  ValidationError,
} from "../errors.ts";
import { type RouteDefinition, routes, routeUrl } from "./routes.ts";
import type { Handler, HandlerResult, Handlers } from "./types.ts";

/**
 * Reads the body as text, whatever its content type. A QStash signature covers the exact bytes
 * that were sent, so the raw text is kept and parsed by hand.
 */
const readRawBody = express.text({ type: () => true, limit: REQUEST_BODY_LIMIT });

function rawBodyOf(req: Request): string {
  return typeof req.body === "string" ? req.body : "";
}

function parseJson(raw: string): { ok: true; value: unknown } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (error) {
    return { ok: false, error };
  }
}

function issuesOf(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

/** Builds the function that turns a request into the validated body its handler expects. */
function bodyReaderFor(route: RouteDefinition, deps: AppDeps): (req: Request) => Promise<unknown> {
  switch (route.kind) {
    case "plain":
      return async () => undefined;

    case "json":
      // A client sent this body: a wrong one is the client's mistake, answered 400.
      return async (req) => {
        const parsed = parseJson(rawBodyOf(req));
        if (!parsed.ok) {
          throw new InvalidJsonError({ cause: parsed.error });
        }
        const result = route.body.safeParse(parsed.value);
        if (!result.success) {
          throw new ValidationError(issuesOf(result.error));
        }
        return result.data;
      };

    case "qstash":
      return async (req) => {
        const raw = rawBodyOf(req);

        // Verify against the URL we published, not against the incoming request URL: behind a proxy
        // or inside Docker the two differ and verification would fail.
        const verification = await deps.verifier.verify({
          signature: req.get(HEADERS.UPSTASH_SIGNATURE) ?? null,
          body: raw,
          url: routeUrl(deps.publicBaseUrl, route),
        });
        if (!verification.ok) {
          throw new InvalidSignatureError(verification.reason, {
            context: { reason: verification.reason },
          });
        }

        // The message is signed, so a bad body is a bad message: retrying the same bytes cannot fix
        // it. Answer 489 so QStash stops and moves it to the dead-letter queue.
        const parsed = parseJson(raw);
        if (!parsed.ok) {
          throw new NonRetryableError(
            {
              code: ERROR_CODES.INVALID_JSON,
              event: LOG_EVENTS.JOB_INVALID_PAYLOAD,
              message: "The message body is not valid JSON",
              logLevel: "error",
            },
            { cause: parsed.error },
          );
        }
        const result = route.body.safeParse(parsed.value);
        if (!result.success) {
          throw new NonRetryableError(
            {
              code: ERROR_CODES.INVALID_PAYLOAD,
              event: LOG_EVENTS.JOB_INVALID_PAYLOAD,
              message: "The message body does not match the expected shape",
              logLevel: "error",
            },
            { context: { issues: issuesOf(result.error) } },
          );
        }
        return result.data;
      };
  }
}

function send(res: express.Response, result: HandlerResult): void {
  res
    .status(result.status)
    .set(result.headers ?? {})
    .json(result.body);
}

/**
 * Registers every route of the route table on the app. For each one it reads and validates the
 * body as the route says, calls its handler and sends the result. Errors thrown anywhere in that
 * chain, including rejected promises, reach the error handler (Express 5 forwards them).
 */
export function mountRoutes(app: Express, handlers: Handlers, deps: AppDeps): void {
  for (const [name, route] of Object.entries(routes) as [keyof Handlers, RouteDefinition][]) {
    if (route.debugOnly === true && !deps.debugEndpoints) {
      continue;
    }
    // The handlers map is typed per route; here every route is handled the same way.
    const handler = handlers[name] as Handler<unknown>;
    const readBody = bodyReaderFor(route, deps);
    const respond: RequestHandler = async (req, res) => {
      const body = await readBody(req);
      const result = await handler({ body, header: (header) => req.get(header) });
      send(res, result);
    };
    const middleware: RequestHandler[] = route.kind === "plain" ? [] : [readRawBody];
    app[route.method](route.path, ...middleware, respond);
  }
}
