import type { Logger } from "./logger.ts";
import type { Mailer } from "./mailer.ts";
import type { JobPublisher, SignatureVerifier } from "./queue.ts";

export interface AppDeps {
  /** Public origin of this app. It is the base of every URL QStash signs, so verification uses it. */
  publicBaseUrl: string;
  debugEndpoints: boolean;
  logger: Logger;
  publisher: JobPublisher;
  verifier: SignatureVerifier;
  mailer: Mailer;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
}
