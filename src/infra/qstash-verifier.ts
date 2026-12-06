import { type Receiver, SignatureError } from "@upstash/qstash";
import { SIGNATURE_FAILURE_REASONS } from "../constants.ts";
import type { SignatureVerifier, VerifyResult } from "../types/queue.ts";

export class QStashSignatureVerifier implements SignatureVerifier {
  readonly #receiver: Receiver;

  constructor(receiver: Receiver) {
    this.#receiver = receiver;
  }

  /**
   * Receiver.verify resolves to true or throws. It never returns false, so we turn a bad signature
   * into a plain result. Any other error means the check itself could not run, so it is rethrown
   * and shows up as a 500 instead of a misleading 401.
   */
  async verify(input: {
    signature: string | null;
    body: string;
    url: string;
  }): Promise<VerifyResult> {
    if (input.signature === null || input.signature === "") {
      return { ok: false, reason: SIGNATURE_FAILURE_REASONS.MISSING };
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
