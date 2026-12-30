// The guards and side effects the journeys name. See journeys/J-100.md and journeys/J-101.md.
import { createHash } from 'node:crypto';
import { getPath } from '@journey-atlas/engine';
import type { Guard, JsonObject, Service } from '@journey-atlas/engine';
import { LoginCodes } from './login-codes.ts';

const text = (ctx: JsonObject, path: string): string => {
  const value = getPath(ctx, path);
  return typeof value === 'string' ? value.trim() : '';
};

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Digits in a phone number, ignoring spaces, dashes, dots, brackets and a leading +. */
export const phoneDigits = (phone: string): number => (/^\+?[\d\s().-]+$/.test(phone) ? phone.replace(/\D/g, '').length : 0);

/** The digits of a login code, which may be typed or pasted with spaces. */
const codeDigits = (ctx: JsonObject): string => text(ctx, 'login.code').replace(/\s/g, '');

/** A member number derived from the email, so the same person always gets the same one. */
const memberNumber = (email: string): string => {
  const hash = createHash('sha256').update(email).digest();
  return `RAD-${(hash.readUInt32BE(0) % 900_000) + 100_000}`;
};

const modemLatency = () => new Promise((resolve) => setTimeout(resolve, 400));

/** The demo sends no email: login codes are printed where the demo runs. */
export const loginCodes = new LoginCodes((email, code) => console.log(`Login code for ${JSON.stringify(email)}: ${code}`));

export const guards: Record<string, Guard> = {
  accountIsValid: (ctx) => text(ctx, 'account.name') !== '' && EMAIL.test(text(ctx, 'account.email')),
  contactIsValid: (ctx) => {
    const digits = phoneDigits(text(ctx, 'contact.phone'));
    return digits >= 7 && digits <= 15 && ['street', 'postcode', 'city', 'country'].every((f) => text(ctx, `contact.${f}`) !== '');
  },
  loginEmailIsValid: (ctx) => EMAIL.test(text(ctx, 'login.email')),
  codeIsSixDigits: (ctx) => /^\d{6}$/.test(codeDigits(ctx)),
  codeWasRight: (ctx) => getPath(ctx, 'login.result') === 'verified',
  codeWasWrong: (ctx) => getPath(ctx, 'login.result') === 'wrong',
};

export const services: Record<string, Service> = {
  /**
   * A stand-in for the accounts service. Fails when the email's domain is fail.example, so the
   * error path can be tried. Otherwise returns a member number derived from the email, so a
   * repeated call for the same person gives the same one.
   */
  'accounts.create': async (ctx) => {
    const email = text(ctx, 'account.email').toLowerCase();
    await modemLatency();
    if (email.endsWith('@fail.example')) throw new Error('accounts service rejected the request');
    return { account: { id: memberNumber(email), createdAt: new Date().toISOString() } };
  },

  /** Sends a login code. Fails for fail.example, and after too many codes to one address. */
  'login.send-code': async (ctx) => {
    const email = text(ctx, 'login.email').toLowerCase();
    await modemLatency();
    if (email.endsWith('@fail.example')) throw new Error('mail service rejected the request');
    const challenge = await loginCodes.send(email, text(ctx, 'login.challenge'));
    const sends = getPath(ctx, 'login.sentTo') === email ? Number(getPath(ctx, 'login.sends') ?? 0) + 1 : 1;
    return { login: { email, sentTo: email, sends, challenge, code: '', result: 'sent' } };
  },

  /** Checks a login code. Who logged in comes from the service's own record, not the context. */
  'login.check-code': async (ctx) => {
    const check = loginCodes.check(text(ctx, 'login.challenge'), codeDigits(ctx));
    if (check.result !== 'verified') return { login: check };
    return { login: { result: 'verified', email: check.email, member: memberNumber(check.email), code: '' } };
  },
};
