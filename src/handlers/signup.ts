import { LOG_EVENTS } from "../constants.ts";
import type { AppDeps } from "../deps.ts";
import { buildWelcomeEmailJob, type SignupRequest } from "../domain/welcome-email.ts";
import { QueueUnavailableError } from "../errors.ts";
import type { Handler } from "../http/types.ts";

export function createSignupHandler(
  deps: AppDeps,
  options: { welcomeDelaySeconds: number },
): Handler<SignupRequest> {
  return async ({ body }) => {
    const job = buildWelcomeEmailJob(body, deps.now(), options.welcomeDelaySeconds);
    const correlationId = job.signupId;
    deps.logger.info(
      { correlationId, event: LOG_EVENTS.SIGNUP_ACCEPTED },
      LOG_EVENTS.SIGNUP_ACCEPTED,
    );

    let result: Awaited<ReturnType<AppDeps["publisher"]["publishWelcomeEmail"]>>;
    try {
      result = await deps.publisher.publishWelcomeEmail(job);
    } catch (error) {
      throw new QueueUnavailableError({ cause: error, context: { correlationId } });
    }

    deps.logger.info(
      {
        correlationId,
        event: LOG_EVENTS.QSTASH_PUBLISHED,
        messageId: result.messageId,
        deduplicated: result.deduplicated,
        deliverAfter: job.deliverAfter,
      },
      LOG_EVENTS.QSTASH_PUBLISHED,
    );
    return {
      status: 202,
      body: {
        signupId: job.signupId,
        messageId: result.messageId,
        deduplicated: result.deduplicated,
        deliverAfter: job.deliverAfter,
      },
    };
  };
}
