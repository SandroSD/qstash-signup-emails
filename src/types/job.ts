import type { z } from "zod";
import type { signupRequestSchema } from "../schemas/signup.ts";
import type { simulationSchema } from "../schemas/simulation.ts";
import type { welcomeEmailJobSchema } from "../schemas/welcome-email-job.ts";

export type Simulation = z.infer<typeof simulationSchema>;
export type SignupRequest = z.infer<typeof signupRequestSchema>;
export type WelcomeEmailJob = z.infer<typeof welcomeEmailJobSchema>;

/** What the job endpoint does for one delivery, decided from the simulation and the retry count. */
export type JobOutcome =
  | { kind: "proceed" }
  | { kind: "fail" }
  | { kind: "non-retryable" }
  | { kind: "retry-after"; seconds: number }
  | { kind: "slow"; ms: number };
