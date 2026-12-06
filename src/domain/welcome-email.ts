import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { SIGNUP_LIMITS, SIMULATION_LIMITS, WELCOME_EMAIL } from "../constants.ts";

/**
 * Failure simulations the demo can trigger on demand. They exist only so a reader can watch
 * QStash react to each kind of response.
 */
export const simulationSchema = z.discriminatedUnion("mode", [
  // Answer 500 on the first `times` deliveries, then succeed.
  z.object({
    mode: z.literal("fail-n"),
    times: z.number().int().min(1).max(SIMULATION_LIMITS.FAIL_N_MAX_TIMES),
  }),
  // Answer 489 with the non-retryable header: QStash must not retry and moves the message to the DLQ.
  z.object({ mode: z.literal("non-retryable") }),
  // Answer 503 with a Retry-After header on the first delivery, then succeed.
  z.object({
    mode: z.literal("retry-after"),
    seconds: z.number().int().min(1).max(SIMULATION_LIMITS.RETRY_AFTER_MAX_SECONDS),
  }),
  // Sleep before answering.
  z.object({
    mode: z.literal("slow"),
    ms: z.number().int().min(1).max(SIMULATION_LIMITS.SLOW_MAX_MS),
  }),
]);

export type Simulation = z.infer<typeof simulationSchema>;

export const signupRequestSchema = z.object({
  email: z.email(),
  name: z.string().trim().min(1).max(SIGNUP_LIMITS.NAME_MAX_LENGTH),
  simulate: simulationSchema.optional(),
});

export type SignupRequest = z.infer<typeof signupRequestSchema>;

/** The message QStash stores and later delivers to the job endpoint. */
export const welcomeEmailJobSchema = z.object({
  v: z.literal(WELCOME_EMAIL.JOB_VERSION),
  signupId: z.uuid(),
  email: z.email(),
  name: z.string().min(1),
  requestedAt: z.iso.datetime(),
  deliverAfter: z.iso.datetime(),
  simulate: simulationSchema.optional(),
});

export type WelcomeEmailJob = z.infer<typeof welcomeEmailJobSchema>;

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

/**
 * Deduplication id for QStash. It is derived from the email address, so publishing the same
 * sign-up twice inside the deduplication window creates only one message. The address is hashed
 * so that no personal data travels in a header or shows up in logs.
 */
export function welcomeDeduplicationId(email: string): string {
  const digest = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  return `${WELCOME_EMAIL.DEDUPLICATION_ID_PREFIX}${digest.slice(0, WELCOME_EMAIL.DEDUPLICATION_ID_HASH_LENGTH)}`;
}

/**
 * Body QStash sends to the failure callback. Its exact shape is not verified yet, so the schema
 * accepts any JSON value and the handler only logs the names of its fields when it is an object.
 */
export const failureCallbackSchema = z.unknown();
