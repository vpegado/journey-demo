// The journey inspector shows J-100's states with Rad 98 and its example contexts, and is off
// unless the demo turns it on.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../src/main.ts';
import type { Demo } from '../src/main.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgres://atlas@localhost:5433/journey_demo';
let on: Demo;
let off: Demo;
const base = (d: Demo) => `http://localhost:${(d.web.address() as { port: number }).port}`;
const get = async (url: string, lang = 'en') => {
  const res = await fetch(url, { headers: { 'Accept-Language': lang } });
  return { status: res.status, html: await res.text() };
};

before(async () => {
  on = await start({ port: 0, enginePort: 0, databaseUrl, inspector: true, quiet: true });
  off = await start({ port: 0, enginePort: 0, databaseUrl, quiet: true });
});

after(async () => {
  await on.stop();
  await off.stop();
});

test('the journey page charts every state of J-100', async () => {
  const { status, html } = await get(`${base(on)}/inspector/journeys/J-100`);
  assert.equal(status, 200);
  for (const state of ['account-details', 'contact-details', 'review', 'create-failed', 'welcome', 'cancelled', 'abandoned']) {
    assert.ok(html.includes(`/inspector/journeys/J-100/states/${state}`), state);
  }
  assert.ok(html.includes('<svg'), 'flow chart');
});

test('a preview draws the step with Rad 98 on the first example', async () => {
  const { status, html } = await get(`${base(on)}/inspector/journeys/J-100/states/review/frame`);
  assert.equal(status, 200);
  assert.ok(html.includes('<rad-review'), 'Rad 98 element');
  assert.ok(html.includes('Dana Kowalski'), 'filled-in example');
  assert.ok(html.includes('rad.js'), 'design system script');
});

test('the preview follows the chosen example and language', async () => {
  const welcome = await get(`${base(on)}/inspector/journeys/J-100/states/welcome/frame?example=created&locale=sv`, 'sv');
  assert.equal(welcome.status, 200);
  assert.ok(welcome.html.includes('RAD-482913'), 'member number from the created example');
  assert.ok(welcome.html.includes('lang="sv"'), 'Swedish');
  const empty = await get(`${base(on)}/inspector/journeys/J-100/states/review/frame?example=`);
  assert.ok(!empty.html.includes('Dana Kowalski'), 'empty context');
});

test('without the option there is no inspector', async () => {
  assert.equal((await get(`${base(off)}/inspector/journeys/J-100`)).status, 404);
});
