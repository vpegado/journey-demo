// J-101 end to end: the web renderer with the Rad 98 mapping, in front of the engine, on the local
// Postgres (npm run db), with the codes read from the stand-in login service instead of an email.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { loginCodes } from '../src/handlers.ts';
import { MAX_ATTEMPTS, MAX_SENDS } from '../src/login-codes.ts';
import { start } from '../src/main.ts';
import type { Demo } from '../src/main.ts';
import { begin as beginJourney } from './support/browser.ts';

let demo: Demo;
let base: string;
const inbox = new Map<string, string>(); // email -> the last code sent to it

before(async () => {
  loginCodes.deliver = (email, code) => void inbox.set(email, code);
  demo = await start({
    port: 0,
    enginePort: 0,
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://atlas@localhost:5433/journey_demo',
    quiet: true,
  });
  base = `http://localhost:${(demo.web.address() as { port: number }).port}`;
});

after(() => demo.stop());

const begin = (lang?: string) => beginJourney(base, 'J-101', lang);
const wrongFor = (email: string) => (inbox.get(email) === '000000' ? '111111' : '000000');

// Each test has its own address, as codes per address are limited.
describe('J-101 login with email code', () => {
  test('logs in with the code that was sent', async () => {
    const j = await begin();
    assert.match(j.step.url, /\/log-in\/[^/]+\/email$/);
    assert.equal(j.state(), 'email');
    await j.send('next', { 'login.email': 'Right@example.com' });
    assert.equal(j.state(), 'code');
    assert.match(j.step.html, /We sent a code to right@example\.com/);
    assert.match(j.step.html, /<rad-text-field name="login.code" [^>]*input-type="code" autocomplete="one-time-code"/);

    const code = inbox.get('right@example.com')!;
    await j.send('check', { 'login.code': `${code.slice(0, 3)} ${code.slice(3)}` });
    assert.equal(j.state(), 'logged-in');
    assert.match(j.step.html, /data-outcome="success"/);
    assert.match(j.step.html, /logged in as right@example\.com, member number RAD-\d{6}\./);
  });

  test('the code that was sent never reaches the browser', async () => {
    const j = await begin();
    await j.send('next', { 'login.email': 'secret@example.com' });
    const code = inbox.get('secret@example.com')!;
    assert.ok(!j.step.html.includes(code), 'page');
    const id = new URL(j.step.url).pathname.split('/')[2];
    const api = `http://localhost:${(demo.api.address() as { port: number }).port}`;
    const rep = (await (await fetch(`${api}/journeys/J-101/instances/${id}`)).json()) as { state: string; context: unknown };
    assert.equal(rep.state, 'code');
    assert.ok(!JSON.stringify(rep.context).includes(code), 'context');
  });

  test('an invalid email address keeps the person on the step', async () => {
    const j = await begin();
    await j.send('next', { 'login.email': 'not-an-email' });
    assert.equal(j.state(), 'email');
    assert.match(j.step.html, /Some details are missing or not valid/);
  });

  test('a wrong code can be tried again, and a malformed one costs no attempt', async () => {
    const email = 'wrong@example.com';
    const j = await begin();
    await j.send('next', { 'login.email': email });
    await j.send('check', { 'login.code': wrongFor(email) });
    assert.equal(j.state(), 'wrong-code');
    assert.match(j.step.html, /You have 4 attempts left/);
    await j.send('check', { 'login.code': '123' });
    assert.equal(j.state(), 'wrong-code');
    await j.send('check', { 'login.code': wrongFor(email) });
    assert.match(j.step.html, /You have 3 attempts left/);
    await j.send('check', { 'login.code': inbox.get(email)! });
    assert.equal(j.state(), 'logged-in');
  });

  test('too many wrong codes need a new one', async () => {
    const email = 'locked@example.com';
    const j = await begin();
    await j.send('next', { 'login.email': email });
    for (let i = 0; i < MAX_ATTEMPTS; i++) await j.send('check', { 'login.code': wrongFor(email) });
    assert.equal(j.state(), 'new-code-needed');
    assert.match(j.step.html, /one wrong code too many/);
    await j.send('resend');
    assert.equal(j.state(), 'code');
    await j.send('check', { 'login.code': inbox.get(email)! });
    assert.equal(j.state(), 'logged-in');
  });

  test('a new code can be sent from the code step, up to a limit', async () => {
    const email = 'resend@example.com';
    const j = await begin();
    await j.send('next', { 'login.email': email });
    await j.send('resend');
    assert.equal(j.state(), 'code');
    assert.match(j.step.html, /We sent a new code to resend@example\.com/);
    await j.send('check', { 'login.code': wrongFor(email) });
    await j.send('resend');
    assert.equal(j.state(), 'code');
    for (let i = 3; i < MAX_SENDS; i++) await j.send('resend');
    await j.send('resend');
    assert.equal(j.state(), 'send-failed');
  });

  test('when the code cannot be sent, the person can retry', async () => {
    const j = await begin();
    await j.send('next', { 'login.email': 'dana@fail.example' });
    assert.equal(j.state(), 'send-failed');
    await j.send('retry');
    assert.equal(j.state(), 'email');
    assert.match(j.step.html, /name="login.email" [^>]*value="dana@fail\.example"/);
  });

  test('Back leads to another address, and Cancel ends the journey', async () => {
    const j = await begin();
    await j.send('next', { 'login.email': 'first@example.com' });
    await j.send('back');
    assert.equal(j.state(), 'email');
    await j.send('next', { 'login.email': 'second@example.com' });
    assert.match(j.step.html, /We sent a code to second@example\.com/);
    await j.send('cancel');
    assert.equal(j.state(), 'cancelled');
    assert.match(j.step.html, /data-outcome="abandoned"/);
  });

  test('speaks Swedish', async () => {
    const j = await begin('sv-SE');
    assert.match(j.step.html, /heading="Logga in"/);
    await j.send('next', { 'login.email': 'sv@example.com' });
    assert.match(j.step.html, /Vi har skickat en kod till sv@example\.com/);
  });
});
