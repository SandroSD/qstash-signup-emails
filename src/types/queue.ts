import type { WelcomeEmailJob } from "./job.ts";

export interface PublishResult {
  messageId: string;
  /** True when QStash accepted the call but did not enqueue a new message (same deduplication id). */
  deduplicated: boolean;
}

export interface JobPublisher {
  publishWelcomeEmail(job: WelcomeEmailJob): Promise<PublishResult>;
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

export interface SignatureVerifier {
  verify(input: { signature: string | null; body: string; url: string }): Promise<VerifyResult>;
}

export interface QStashSettings {
  /** Public origin of this app, without a trailing slash. QStash delivers messages to it. */
  publicBaseUrl: string;
  delaySeconds: number;
  retries: number;
  /** Optional retry delay expression in milliseconds, for example "1000 * (1 + retried)". */
  retryDelay: string | undefined;
}
