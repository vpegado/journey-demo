// The stand-in for a login service that emails one-time codes. It keeps the codes in memory, on
// the server: a journey's context is sent to the browser, so the context only ever holds a random
// challenge id. See journeys/J-101.md.
import { randomInt, randomUUID, timingSafeEqual } from 'node:crypto';

const MINUTE = 60_000;
export const CODE_LIFETIME_MS = 10 * MINUTE;
export const MAX_ATTEMPTS = 5;
export const MAX_SENDS = 5;
export const SEND_WINDOW_MS = 15 * MINUTE;

export type CheckResult = { result: 'verified'; email: string } | { result: 'wrong'; attemptsLeft: number } | { result: 'locked' | 'expired' };

/** Delivers a code to an address. */
export type Deliver = (email: string, code: string) => void | Promise<void>;

interface Challenge {
  email: string;
  code: string;
  expires: number;
  attemptsLeft: number;
}

export class LoginCodes {
  /** Public so tests can read the codes. */
  deliver: Deliver;
  private readonly now: () => number;
  private readonly challenges = new Map<string, Challenge>();
  private readonly sends = new Map<string, number[]>(); // email -> when codes were sent to it

  constructor(deliver: Deliver, now: () => number = Date.now) {
    this.deliver = deliver;
    this.now = now;
  }

  /** Sends a new code and returns its challenge id. The code `replaces` stands for stops working. */
  async send(email: string, replaces?: string): Promise<string> {
    const now = this.now();
    this.prune(now);
    // Each new code brings new guesses, so the codes per address are limited too.
    const recent = this.sends.get(email) ?? [];
    if (recent.length >= MAX_SENDS) throw new Error('too many codes sent to this address');
    this.sends.set(email, [...recent, now]);

    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await this.deliver(email, code);
    if (replaces) this.challenges.delete(replaces);
    const id = randomUUID();
    this.challenges.set(id, { email, code, expires: now + CODE_LIFETIME_MS, attemptsLeft: MAX_ATTEMPTS });
    return id;
  }

  /** Checks a code. A code works once, and stops working after MAX_ATTEMPTS wrong guesses. */
  check(id: string, code: string): CheckResult {
    const challenge = this.challenges.get(id);
    if (!challenge || challenge.expires <= this.now()) {
      this.challenges.delete(id);
      return { result: 'expired' };
    }
    const given = Buffer.from(code);
    const expected = Buffer.from(challenge.code);
    if (given.length === expected.length && timingSafeEqual(given, expected)) {
      this.challenges.delete(id);
      return { result: 'verified', email: challenge.email };
    }
    challenge.attemptsLeft -= 1;
    if (challenge.attemptsLeft > 0) return { result: 'wrong', attemptsLeft: challenge.attemptsLeft };
    this.challenges.delete(id);
    return { result: 'locked' };
  }

  private prune(now: number): void {
    for (const [id, c] of this.challenges) if (c.expires <= now) this.challenges.delete(id);
    for (const [email, times] of this.sends) {
      const recent = times.filter((t) => t > now - SEND_WINDOW_MS);
      if (recent.length) this.sends.set(email, recent);
      else this.sends.delete(email);
    }
  }
}
