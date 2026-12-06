import {
  ERROR_CODES,
  HEADERS,
  HTTP_STATUS,
  LOG_EVENTS,
  NON_RETRYABLE_HEADER_VALUE,
  NON_RETRYABLE_STATUS,
} from "../constants.ts";
import type { AppErrorOptions, LogLevel, NonRetryableErrorInput } from "../types/errors.ts";
import { AppError } from "./app-error.ts";

/**
 * Tells QStash not to retry: it answers 489 with the Upstash-NonRetryable-Error header and the
 * message goes straight to the dead-letter queue. Use it when retrying cannot fix the problem.
 */
export class NonRetryableError extends AppError {
  readonly status = NON_RETRYABLE_STATUS;
  readonly code: string;
  readonly event: string;
  override readonly headers = { [HEADERS.UPSTASH_NON_RETRYABLE_ERROR]: NON_RETRYABLE_HEADER_VALUE };
  override readonly logLevel: LogLevel;

  constructor(input: NonRetryableErrorInput, options?: AppErrorOptions) {
    super(input.message, options);
    this.code = input.code;
    this.event = input.event;
    this.logLevel = input.logLevel ?? "warn";
  }
}

/** The demo asked for a failure: QStash sees a 500 and retries. */
export class SimulatedFailureError extends AppError {
  readonly status = HTTP_STATUS.INTERNAL_SERVER_ERROR;
  readonly code = ERROR_CODES.SIMULATED_FAILURE;
  readonly event = LOG_EVENTS.JOB_FAILED_SIMULATED;

  constructor(options?: AppErrorOptions) {
    super("Simulated failure requested by the sign-up", options);
  }
}

/** The demo asked for a 503 with Retry-After: QStash waits that long before the next delivery. */
export class SimulatedUnavailableError extends AppError {
  readonly status = HTTP_STATUS.SERVICE_UNAVAILABLE;
  readonly code = ERROR_CODES.SIMULATED_UNAVAILABLE;
  readonly event = LOG_EVENTS.JOB_RETRY_AFTER;
  override readonly headers: Record<string, string>;

  constructor(retryAfterSeconds: number, options?: AppErrorOptions) {
    super(`Simulated unavailable, retry after ${retryAfterSeconds} s`, options);
    this.headers = { [HEADERS.RETRY_AFTER]: String(retryAfterSeconds) };
  }
}
