import { z } from "zod";
import { SIGNUP_LIMITS } from "../constants.ts";
import { simulationSchema } from "./simulation.ts";

/** Body of POST /signup. */
export const signupRequestSchema = z.object({
  email: z.email(),
  name: z.string().trim().min(1).max(SIGNUP_LIMITS.NAME_MAX_LENGTH),
  simulate: simulationSchema.optional(),
});
