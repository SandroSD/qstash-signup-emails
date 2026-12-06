import { z } from "zod";
import { SIMULATION_LIMITS } from "../constants.ts";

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
