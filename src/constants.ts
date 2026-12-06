/**
 * Every constant the app shares lives here: header names, limits, labels, error codes and log events.
 * Keep literals out of the rest of the code so each one has a single place to change.
 */

/** HTTP status QStash understands as "do not retry this message": it goes straight to the dead-letter queue. */
export const NON_RETRYABLE_STATUS = 489;

/** Value QStash expects in the `Upstash-NonRetryable-Error` header. */
export const NON_RETRYABLE_HEADER_VALUE = "true";

/** HTTP status codes the app answers with, so no handler or error class carries a bare number. */
export const HTTP_STATUS = {
  OK: 200,
  ACCEPTED: 202,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
} as const;

/** Reasons the verifier reports when it rejects a delivery without asking the Receiver. */
export const SIGNATURE_FAILURE_REASONS = {
  MISSING: "missing_signature",
} as const;

export const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;

/** Values the app uses when an environment variable is empty or missing. */
export const CONFIG_DEFAULTS = {
  PORT: 3000,
  LOG_LEVEL: "info",
  QSTASH_URL: "http://localhost:8080",
  WELCOME_DELAY_SECONDS: 30,
  QSTASH_RETRIES: 3,
} as const;

/** Values of the `status` field in successful JSON responses. */
export const RESPONSE_STATUS = {
  OK: "ok",
  SENT: "sent",
  ALREADY_SENT: "already_sent",
  RECEIVED: "received",
} as const;

export const HEADERS = {
  UPSTASH_SIGNATURE: "upstash-signature",
  UPSTASH_RETRIED: "upstash-retried",
  UPSTASH_MESSAGE_ID: "upstash-message-id",
  UPSTASH_NON_RETRYABLE_ERROR: "Upstash-NonRetryable-Error",
  RETRY_AFTER: "Retry-After",
} as const;

/** Largest request body the app reads. QStash's free plan allows messages of up to 1 MB. */
export const REQUEST_BODY_LIMIT = "1mb";

export const WELCOME_EMAIL = {
  /** Version of the job payload, so a future change to its shape can be told apart. */
  JOB_VERSION: 1,
  /** Label attached to the QStash message, shown in its logs. */
  LABEL: "welcome-email",
  DEDUPLICATION_ID_PREFIX: "welcome-",
  DEDUPLICATION_ID_HASH_LENGTH: 32,
} as const;

export const SIGNUP_LIMITS = {
  NAME_MAX_LENGTH: 100,
} as const;

export const SIMULATION_LIMITS = {
  FAIL_N_MAX_TIMES: 10,
  RETRY_AFTER_MAX_SECONDS: 60,
  SLOW_MAX_MS: 60_000,
} as const;

/** Machine readable error codes returned in the `error` field of every error response. */
export const ERROR_CODES = {
  INVALID_JSON: "invalid_json",
  INVALID_REQUEST: "invalid_request",
  INVALID_PAYLOAD: "invalid_payload",
  INVALID_SIGNATURE: "invalid_signature",
  SIMULATION_DISABLED: "simulation_disabled",
  NOT_FOUND: "not_found",
  PAYLOAD_TOO_LARGE: "payload_too_large",
  QUEUE_UNAVAILABLE: "queue_unavailable",
  SIMULATED_FAILURE: "simulated_failure",
  SIMULATED_NON_RETRYABLE: "simulated_non_retryable",
  SIMULATED_UNAVAILABLE: "simulated_unavailable",
  INTERNAL_ERROR: "internal_error",
} as const;

/** Names of the structured log events, so logs can be searched and measured by name. */
export const LOG_EVENTS = {
  SERVER_LISTENING: "server.listening",
  SERVER_STOPPING: "server.stopping",
  SIGNUP_ACCEPTED: "signup.accepted",
  QSTASH_PUBLISHED: "qstash.published",
  QSTASH_PUBLISH_FAILED: "qstash.publish_failed",
  JOB_RECEIVED: "job.received",
  JOB_SIGNATURE_INVALID: "job.signature_invalid",
  JOB_INVALID_PAYLOAD: "job.invalid_payload",
  JOB_DUPLICATE_SKIPPED: "job.duplicate_skipped",
  JOB_FAILED_SIMULATED: "job.failed_simulated",
  JOB_NON_RETRYABLE: "job.non_retryable",
  JOB_RETRY_AFTER: "job.retry_after",
  MAIL_SENT: "mail.sent",
  DLQ_CALLBACK: "dlq.callback",
  REQUEST_REJECTED: "request.rejected",
  REQUEST_NOT_FOUND: "request.not_found",
  REQUEST_TOO_LARGE: "request.too_large",
  UNHANDLED_ERROR: "error.unhandled",
} as const;
