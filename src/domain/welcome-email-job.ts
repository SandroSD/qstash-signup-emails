import { randomUUID } from "node:crypto";
import { WELCOME_EMAIL } from "../constants.ts";
import type { SignupRequest, WelcomeEmailJob } from "../types/job.ts";

export function buildWelcomeEmailJob(
  request: SignupRequest,
  now: Date,
  delaySeconds: number,
): WelcomeEmailJob {
  return {
    v: WELCOME_EMAIL.JOB_VERSION,
    signupId: randomUUID(),
    email: request.email,
    name: request.name,
    requestedAt: now.toISOString(),
    deliverAfter: new Date(now.getTime() + delaySeconds * 1000).toISOString(),
    simulate: request.simulate,
  };
}
