// The guards and side effects J-100 names. See journeys/J-100.md.
import { createHash } from 'node:crypto';
import { getPath } from '@journey-atlas/engine';
import type { Guard, JsonObject, Service } from '@journey-atlas/engine';

const text = (ctx: JsonObject, path: string): string => {
  const value = getPath(ctx, path);
  return typeof value === 'string' ? value.trim() : '';
};

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Digits in a phone number, ignoring spaces, dashes, dots, brackets and a leading +. */
export const phoneDigits = (phone: string): number => (/^\+?[\d\s().-]+$/.test(phone) ? phone.replace(/\D/g, '').length : 0);

export const guards: Record<string, Guard> = {
  accountIsValid: (ctx) => text(ctx, 'account.name') !== '' && EMAIL.test(text(ctx, 'account.email')),
  contactIsValid: (ctx) => {
    const digits = phoneDigits(text(ctx, 'contact.phone'));
    return digits >= 7 && digits <= 15 && ['street', 'postcode', 'city', 'country'].every((f) => text(ctx, `contact.${f}`) !== '');
  },
};

export const services: Record<string, Service> = {
  /**
   * A stand-in for the accounts service. Fails when the email's domain is fail.example, so the
   * error path can be tried. Otherwise returns a member number derived from the email, so a
   * repeated call for the same person gives the same one.
   */
  'accounts.create': async (ctx) => {
    const email = text(ctx, 'account.email').toLowerCase();
    await new Promise((resolve) => setTimeout(resolve, 400)); // a modem's worth of latency
    if (email.endsWith('@fail.example')) throw new Error('accounts service rejected the request');
    const hash = createHash('sha256').update(email).digest();
    const member = `RAD-${(hash.readUInt32BE(0) % 900_000) + 100_000}`;
    return { account: { id: member, createdAt: new Date().toISOString() } };
  },
};
