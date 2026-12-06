import { ERROR_CODES, HEADERS, LOG_EVENTS, NON_RETRYABLE_STATUS } from "./constants.ts";

export interface ErrorIssue {
  path: string;
  message: string;
}

export interface AppErrorOptions {
  /** The error that caused this one. It is logged, never sent to the client. */
  cause?: unknown;
  /** Extra fields added to the log line, for example the correlation id. */
  context?: Record<string, unknown>;
}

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
  readonly logLevel: "warn" | "error" = "warn";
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

export class InvalidJsonError extends AppError {
  readonly status = 400;
  readonly code = ERROR_CODES.INVALID_JSON;
  readonly event = LOG_EVENTS.REQUEST_REJECTED;

  constructor(options?: AppErrorOptions) {
    super("The request body is not valid JSON", options);
  }
}

export class ValidationError extends AppError {
  readonly status = 400;
  readonly code = ERROR_CODES.INVALID_REQUEST;
  readonly event = LOG_EVENTS.REQUEST_REJECTED;
  readonly issues: ErrorIssue[];

  constructor(issues: ErrorIssue[], options?: AppErrorOptions) {
    super("The request body does not match the expected shape", options);
    this.issues = issues;
  }

  override toJSON(): Record<string, unknown> {
    return { error: this.code, issues: this.issues };
  }
}

export class NotFoundError extends AppError {
  readonly status = 404;
  readonly code = ERROR_CODES.NOT_FOUND;
  readonly event = LOG_EVENTS.REQUEST_NOT_FOUND;

  constructor(options?: AppErrorOptions) {
    super("Route not found", options);
  }
}

export class PayloadTooLargeError extends AppError {
  readonly status = 413;
  readonly code = ERROR_CODES.PAYLOAD_TOO_LARGE;
  readonly event = LOG_EVENTS.REQUEST_TOO_LARGE;

  constructor(options?: AppErrorOptions) {
    super("The request body is too large", options);
  }
}

/** The Upstash-Signature header is missing or does not match the request. */
export class InvalidSignatureError extends AppError {
  readonly status = 401;
  readonly code = ERROR_CODES.INVALID_SIGNATURE;
  readonly event = LOG_EVENTS.JOB_SIGNATURE_INVALID;

  constructor(reason: string, options?: AppErrorOptions) {
    super(reason, options);
  }
}

/**
 * Tells QStash not to retry: it answers 489 with the Upstash-NonRetryable-Error header and the
 * message goes straight to the dead-letter queue. Use it when retrying cannot fix the problem.
 */
export class NonRetryableError extends AppError {
  readonly status = NON_RETRYABLE_STATUS;
  readonly code: string;
  readonly event: string;
  override readonly headers = { [HEADERS.UPSTASH_NON_RETRYABLE_ERROR]: "true" };

  override readonly logLevel: "warn" | "error";

  constructor(
    input: { code: string; event: string; message: string; logLevel?: "warn" | "error" },
    options?: AppErrorOptions,
  ) {
    super(input.message, options);
    this.code = input.code;
    this.event = input.event;
    this.logLevel = input.logLevel ?? "warn";
  }
}

/** The demo asked for a failure: QStash sees a 500 and retries. */
export class SimulatedFailureError extends AppError {
  readonly status = 500;
  readonly code = ERROR_CODES.SIMULATED_FAILURE;
  readonly event = LOG_EVENTS.JOB_FAILED_SIMULATED;

  constructor(options?: AppErrorOptions) {
    super("Simulated failure requested by the sign-up", options);
  }
}

/** The demo asked for a 503 with Retry-After: QStash waits that long before the next delivery. */
export class SimulatedUnavailableError extends AppError {
  readonly status = 503;
  readonly code = ERROR_CODES.SIMULATED_UNAVAILABLE;
  readonly event = LOG_EVENTS.JOB_RETRY_AFTER;
  override readonly headers: Record<string, string>;

  constructor(retryAfterSeconds: number, options?: AppErrorOptions) {
    super(`Simulated unavailable, retry after ${retryAfterSeconds} s`, options);
    this.headers = { [HEADERS.RETRY_AFTER]: String(retryAfterSeconds) };
  }
}

/** QStash could not be reached or rejected the publish. */
export class QueueUnavailableError extends AppError {
  readonly status = 502;
  readonly code = ERROR_CODES.QUEUE_UNAVAILABLE;
  readonly event = LOG_EVENTS.QSTASH_PUBLISH_FAILED;
  override readonly logLevel = "error";

  constructor(options?: AppErrorOptions) {
    super("The queue is unavailable", options);
  }
}
