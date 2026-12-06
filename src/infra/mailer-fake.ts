export interface SentEmail {
  signupId: string;
  to: string;
  name: string;
  subject: string;
  messageId: string | null;
  /** 1 for the first delivery attempt that reached the mailer, 2 for the first retry, and so on. */
  attempt: number;
  sentAt: string;
}

export type EmailToSend = Omit<SentEmail, "sentAt">;

/**
 * A mailer that does not send anything. It keeps every "sent" email in memory, keyed by sign-up
 * id, so the demo and the tests can check what would have been delivered.
 */
export class FakeMailer {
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
