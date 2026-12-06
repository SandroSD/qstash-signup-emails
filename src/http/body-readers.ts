import express, { type Request } from "express";
import type { z } from "zod";
import { ERROR_CODES, HEADERS, LOG_EVENTS, REQUEST_BODY_LIMIT } from "../constants.ts";
import { NonRetryableError } from "../errors/job-errors.ts";
import {
  InvalidJsonError,
  InvalidSignatureError,
  ValidationError,
} from "../errors/request-errors.ts";
import type { AppDeps } from "../types/deps.ts";
import type { RouteDefinition } from "../types/http.ts";
import { routeUrl } from "./routes.ts";

/**
 * Reads the body as text, whatever its content type. A QStash signature covers the exact bytes
 * that were sent, so the raw text is kept and parsed by hand.
 */
export const readRawBody = express.text({ type: () => true, limit: REQUEST_BODY_LIMIT });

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
export function bodyReaderFor(
  route: RouteDefinition,
  deps: AppDeps,
): (req: Request) => Promise<unknown> {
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
