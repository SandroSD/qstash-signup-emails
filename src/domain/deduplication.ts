import { createHash } from "node:crypto";
import { WELCOME_EMAIL } from "../constants.ts";

/**
 * Deduplication id for QStash. It is derived from the email address, so publishing the same
 * sign-up twice inside the deduplication window creates only one message. The address is hashed
 * so that no personal data travels in a header or shows up in logs.
 */
export function welcomeDeduplicationId(email: string): string {
  const digest = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  const hash = digest.slice(0, WELCOME_EMAIL.DEDUPLICATION_ID_HASH_LENGTH);
  return `${WELCOME_EMAIL.DEDUPLICATION_ID_PREFIX}${hash}`;
}
