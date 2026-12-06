import type { EmailToSend, Mailer, SentEmail } from "../types/mailer.ts";

/**
 * A mailer that does not send anything. It keeps every "sent" email in memory, keyed by sign-up
 * id, so the demo and the tests can check what would have been delivered.
 */
export class FakeMailer implements Mailer {
  readonly #sent = new Map<string, SentEmail>();

  has(signupId: string): boolean {
    return this.#sent.has(signupId);
  }

  send(email: EmailToSend, now: Date): SentEmail {
    const sent: SentEmail = { ...email, sentAt: now.toISOString() };
    this.#sent.set(email.signupId, sent);
    return sent;
  }

  list(): SentEmail[] {
    return [...this.#sent.values()];
  }
}
