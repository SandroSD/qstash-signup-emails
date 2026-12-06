export interface ErrorIssue {
  path: string;
  message: string;
}

export type LogLevel = "warn" | "error";

export interface AppErrorOptions {
  /** The error that caused this one. It is logged, never sent to the client. */
  cause?: unknown;
  /** Extra fields added to the log line, for example the correlation id. */
  context?: Record<string, unknown>;
}

export interface NonRetryableErrorInput {
  code: string;
  event: string;
  message: string;
  logLevel?: LogLevel;
}
