import type { AppErrorOptions, LogLevel } from "../types/errors.ts";

/**
 * Base class of every error the app throws on purpose. The error handler turns it into an HTTP
 * response using `status`, `code` and `headers`, and logs it with `event`. Anything that is not an
 * AppError is treated as a bug and answered with a generic 500.
 */
export abstract class AppError extends Error {
  abstract readonly status: number;
  /** Machine readable code, sent to the client in the `error` field. */
  abstract readonly code: string;
  /** Name of the log event, see LOG_EVENTS. */
  abstract readonly event: string;
  readonly headers: Record<string, string> = {};
  /** Level of the log line the error handler writes for this error. */
  readonly logLevel: LogLevel = "warn";
  readonly context: Record<string, unknown>;

  constructor(message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = new.target.name;
    this.context = options.context ?? {};
  }

  /** The JSON body of the error response. Never put internal details in it. */
  toJSON(): Record<string, unknown> {
    return { error: this.code };
  }
}
