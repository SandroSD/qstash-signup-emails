import { ERROR_CODES, HEADERS, HTTP_STATUS, LOG_EVENTS, RESPONSE_STATUS } from "../constants.ts";
import { decideOutcome } from "../domain/failure-sim.ts";
import {
  NonRetryableError,
  SimulatedFailureError,
  SimulatedUnavailableError,
} from "../errors/job-errors.ts";
import type { AppDeps } from "../types/deps.ts";
import type { Handler } from "../types/http.ts";
import type { WelcomeEmailJob } from "../types/job.ts";

/** Value of the Upstash-Retried header: 0 on the first delivery, 1 on the first retry, and so on. */
function parseRetried(value: string | undefined): number {
  const retried = Number(value ?? "0");
  return Number.isInteger(retried) && retried >= 0 ? retried : 0;
}

export function createWelcomeEmailHandler(deps: AppDeps): Handler<WelcomeEmailJob> {
  return async ({ body: job, header }) => {
    const retried = parseRetried(header(HEADERS.UPSTASH_RETRIED));
    const messageId = header(HEADERS.UPSTASH_MESSAGE_ID) ?? null;
    const logContext = { correlationId: job.signupId, messageId, retried };

    deps.logger.info(
      {
        ...logContext,
        event: LOG_EVENTS.JOB_RECEIVED,
        lagMs: deps.now().getTime() - Date.parse(job.deliverAfter),
      },
      LOG_EVENTS.JOB_RECEIVED,
    );

    // QStash delivers at least once: the same message can arrive again after it was already handled.
    if (deps.mailer.has(job.signupId)) {
      deps.logger.info(
        { ...logContext, event: LOG_EVENTS.JOB_DUPLICATE_SKIPPED },
        LOG_EVENTS.JOB_DUPLICATE_SKIPPED,
      );
      return { status: HTTP_STATUS.OK, body: { status: RESPONSE_STATUS.ALREADY_SENT } };
    }

    const outcome = decideOutcome(job.simulate, retried);
    switch (outcome.kind) {
      case "fail":
        throw new SimulatedFailureError({ context: logContext });
      case "non-retryable":
        throw new NonRetryableError(
          {
            code: ERROR_CODES.SIMULATED_NON_RETRYABLE,
            event: LOG_EVENTS.JOB_NON_RETRYABLE,
            message: "Non-retryable failure requested by the sign-up",
          },
          { context: logContext },
        );
      case "retry-after":
        throw new SimulatedUnavailableError(outcome.seconds, {
          context: { ...logContext, seconds: outcome.seconds },
        });
      case "slow":
        await deps.sleep(outcome.ms);
        // A slow delivery can overlap with a second one for the same message. Check again after
        // waiting, because the other one may have sent the email in the meantime.
        if (deps.mailer.has(job.signupId)) {
          deps.logger.info(
            { ...logContext, event: LOG_EVENTS.JOB_DUPLICATE_SKIPPED },
            LOG_EVENTS.JOB_DUPLICATE_SKIPPED,
          );
          return { status: HTTP_STATUS.OK, body: { status: RESPONSE_STATUS.ALREADY_SENT } };
        }
        break;
      case "proceed":
        break;
    }

    deps.mailer.send(
      {
        signupId: job.signupId,
        to: job.email,
        name: job.name,
        subject: `Welcome, ${job.name}!`,
        messageId,
        attempt: retried + 1,
      },
      deps.now(),
    );
    deps.logger.info({ ...logContext, event: LOG_EVENTS.MAIL_SENT }, LOG_EVENTS.MAIL_SENT);
    return { status: HTTP_STATUS.OK, body: { status: RESPONSE_STATUS.SENT } };
  };
}
