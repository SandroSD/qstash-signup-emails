import type { ErrorRequestHandler, RequestHandler } from "express";
import { ERROR_CODES, HTTP_STATUS, LOG_EVENTS } from "../constants.ts";
import { AppError } from "../errors/app-error.ts";
import { NotFoundError, PayloadTooLargeError } from "../errors/request-errors.ts";
import type { Logger } from "../types/logger.ts";

/** Any request that matched no route ends here. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new NotFoundError());
};

/** body-parser reports an oversized body with this type; everything else it throws is a bug. */
function isTooLarge(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  );
}

/**
 * The only place that turns an error into a response and a log line. An AppError carries its own
 * status, code and headers. Anything else is a bug: it is logged with its stack and the client only
 * sees a generic 500.
 */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    const appError = isTooLarge(error) ? new PayloadTooLargeError({ cause: error }) : error;
    if (appError instanceof AppError) {
      // Expected client and simulated errors need no stack trace; a bug or an upstream failure does.
      const err = appError.cause ?? (appError.logLevel === "error" ? appError : undefined);
      logger[appError.logLevel](
        {
          ...appError.context,
          event: appError.event,
          status: appError.status,
          code: appError.code,
          ...(err === undefined ? {} : { err }),
        },
        appError.event,
      );
      res.status(appError.status).set(appError.headers).json(appError.toJSON());
      return;
    }

    logger.error({ event: LOG_EVENTS.UNHANDLED_ERROR, err: error }, LOG_EVENTS.UNHANDLED_ERROR);
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: ERROR_CODES.INTERNAL_ERROR });
  };
}
