import { type Receiver, SignatureError } from "@upstash/qstash";
import type { SignatureVerifier, VerifyResult } from "../types/queue.ts";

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
