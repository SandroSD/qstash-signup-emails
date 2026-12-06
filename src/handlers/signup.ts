import { HTTP_STATUS, LOG_EVENTS } from "../constants.ts";
import { buildWelcomeEmailJob } from "../domain/welcome-email-job.ts";
import { QueueUnavailableError } from "../errors/queue-errors.ts";
import { SimulationDisabledError } from "../errors/request-errors.ts";
import type { AppDeps } from "../types/deps.ts";
import type { Handler } from "../types/http.ts";
import type { SignupRequest } from "../types/job.ts";

export function createSignupHandler(
  deps: AppDeps,
  options: { welcomeDelaySeconds: number },
): Handler<SignupRequest> {
  return async ({ body }) => {
    // Failure simulations are for demos. A public sign-up endpoint must not let anyone trigger them.
    if (body.simulate !== undefined && !deps.debugEndpoints) {
      throw new SimulationDisabledError();
    }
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
      status: HTTP_STATUS.ACCEPTED,
      body: {
        signupId: job.signupId,
        messageId: result.messageId,
        deduplicated: result.deduplicated,
        deliverAfter: job.deliverAfter,
      },
    };
  };
}
