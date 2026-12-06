import type { Logger } from "./infra/logger.ts";
import type { FakeMailer } from "./infra/mailer-fake.ts";
import type { JobPublisher, SignatureVerifier } from "./infra/qstash.ts";

export interface AppDeps {
  /** Public origin of this app. It is the base of every URL QStash signs, so verification uses it. */
  publicBaseUrl: string;
  debugEndpoints: boolean;
  logger: Logger;
  publisher: JobPublisher;
  verifier: SignatureVerifier;
  mailer: FakeMailer;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
}
