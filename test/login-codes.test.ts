// The stand-in login service: how long a code works, how often, and how many are sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CODE_LIFETIME_MS, LoginCodes, MAX_ATTEMPTS, MAX_SENDS, SEND_WINDOW_MS } from '../src/login-codes.ts';

const EMAIL = 'dana@example.com';

function setup() {
  const clock = { now: 1_000_000 };
  const sent: string[] = [];
  const codes = new LoginCodes((_email, code) => void sent.push(code), () => clock.now);
  return { clock, codes, last: () => sent.at(-1)!, wrong: () => (sent.at(-1) === '000000' ? '111111' : '000000') };
}

test('a code is six digits and works once', async () => {
  const { codes, last } = setup();
  const id = await codes.send(EMAIL);
  assert.match(last(), /^\d{6}$/);
  assert.deepEqual(codes.check(id, last()), { result: 'verified', email: EMAIL });
  assert.deepEqual(codes.check(id, last()), { result: 'expired' });
});

test('a code expires', async () => {
  const { clock, codes, last } = setup();
  const id = await codes.send(EMAIL);
  clock.now += CODE_LIFETIME_MS;
  assert.deepEqual(codes.check(id, last()), { result: 'expired' });
});

test('too many wrong attempts lock the code, even for the right one', async () => {
  const { codes, last, wrong } = setup();
  const id = await codes.send(EMAIL);
  for (let left = MAX_ATTEMPTS - 1; left > 0; left--) assert.deepEqual(codes.check(id, wrong()), { result: 'wrong', attemptsLeft: left });
  assert.deepEqual(codes.check(id, wrong()), { result: 'locked' });
  assert.notEqual(codes.check(id, last()).result, 'verified');
});

test('a new code replaces the earlier one', async () => {
  const { codes, last } = setup();
  const first = await codes.send(EMAIL);
  const firstCode = last();
  const second = await codes.send(EMAIL, first);
  assert.deepEqual(codes.check(first, firstCode), { result: 'expired' });
  assert.equal(codes.check(second, last()).result, 'verified');
});

test('an address gets a limited number of codes at a time', async () => {
  const { clock, codes } = setup();
  for (let i = 0; i < MAX_SENDS; i++) await codes.send(EMAIL);
  await assert.rejects(codes.send(EMAIL), /too many codes/);
  await codes.send('other@example.com');
  clock.now += SEND_WINDOW_MS;
  await codes.send(EMAIL);
});
