import { ERROR_CODES, HTTP_STATUS, LOG_EVENTS } from "../constants.ts";
import type { AppErrorOptions } from "../types/errors.ts";
import { AppError } from "./app-error.ts";

/** QStash could not be reached or rejected the publish. */
export class QueueUnavailableError extends AppError {
  readonly status = HTTP_STATUS.BAD_GATEWAY;
  readonly code = ERROR_CODES.QUEUE_UNAVAILABLE;
  readonly event = LOG_EVENTS.QSTASH_PUBLISH_FAILED;
  override readonly logLevel = "error";

  constructor(options?: AppErrorOptions) {
    super("The queue is unavailable", options);
  }
}
