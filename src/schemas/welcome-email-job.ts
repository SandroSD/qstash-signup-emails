import { z } from "zod";
import { WELCOME_EMAIL } from "../constants.ts";
import { simulationSchema } from "./simulation.ts";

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
