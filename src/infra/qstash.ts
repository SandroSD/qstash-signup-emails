import { Client, Receiver, SignatureError } from "@upstash/qstash";
import { type WelcomeEmailJob, welcomeDeduplicationId } from "../domain/welcome-email.ts";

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

export class QStashPublisher implements JobPublisher {
  readonly #client: Client;
  readonly #settings: QStashSettings;

  constructor(client: Client, settings: QStashSettings) {
    this.#client = client;
    this.#settings = settings;
  }

  async publishWelcomeEmail(job: WelcomeEmailJob): Promise<PublishResult> {
    const { publicBaseUrl, delaySeconds, retries, retryDelay } = this.#settings;
    const response = await this.#client.publishJSON({
      url: `${publicBaseUrl}/jobs/welcome-email`,
      body: job,
      delay: delaySeconds,
      retries,
      deduplicationId: welcomeDeduplicationId(job.email),
      failureCallback: `${publicBaseUrl}/jobs/welcome-email/failed`,
      label: "welcome-email",
      ...(retryDelay === undefined ? {} : { retryDelay }),
    });
    return { messageId: response.messageId, deduplicated: response.deduplicated ?? false };
  }
}

export class QStashSignatureVerifier implements SignatureVerifier {
  readonly #receiver: Receiver;

  constructor(receiver: Receiver) {
    this.#receiver = receiver;
  }

  /**
   * Receiver.verify resolves to true or throws. It never returns false, so we turn a bad signature
   * into a plain result. Any other error (for example missing signing keys) is a bug in our
   * configuration and is rethrown so it shows up as a 500 instead of a misleading 401.
   */
  async verify(input: {
    signature: string | null;
    body: string;
    url: string;
  }): Promise<VerifyResult> {
    if (input.signature === null || input.signature === "") {
      return { ok: false, reason: "missing_signature" };
    }
    try {
      await this.#receiver.verify({ signature: input.signature, body: input.body, url: input.url });
      return { ok: true };
    } catch (error) {
      if (error instanceof SignatureError) {
        return { ok: false, reason: error.message };
      }
      throw error;
    }
  }
}

export function createQStashClient(config: { baseUrl: string; token: string }): Client {
  // devMode is off on purpose: the URL and the token come from the environment, never from the SDK's
  // automatic dev server.
  return new Client({ baseUrl: config.baseUrl, token: config.token, devMode: false });
}

export function createQStashReceiver(config: {
  currentSigningKey: string;
  nextSigningKey: string;
}): Receiver {
  return new Receiver({ ...config, devMode: false });
}
