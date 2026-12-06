import { ERROR_CODES, LOG_EVENTS } from "../constants.ts";
import type { AppErrorOptions, ErrorIssue } from "../types/errors.ts";
import { AppError } from "./app-error.ts";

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
