// J-100 end to end: the web renderer with the Rad 98 mapping, in front of the engine, on the local
// Postgres (npm run db). Requests are made as htmx makes them.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../src/main.ts';
import type { Demo } from '../src/main.ts';

let demo: Demo;
let base: string;

before(async () => {
  demo = await start({
    port: 0,
    enginePort: 0,
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://atlas@localhost:5433/journey_demo',
    quiet: true,
  });
  base = `http://localhost:${(demo.web.address() as { port: number }).port}`;
});

after(() => demo.stop());

/** One instance as a browser sees it: its URL, the step on screen and its ETag. */
async function begin(lang = 'en') {
  const res = await fetch(`${base}/journeys/J-100/instances`, { method: 'POST', redirect: 'manual', headers: { 'Accept-Language': lang } });
  assert.equal(res.status, 303);
  const url = new URL(res.headers.get('location')!, base).href;
  const page = await (await fetch(url, { headers: { 'Accept-Language': lang } })).text();
  const step = { url, html: page, etag: etagOf(page), lang };
  return {
    step,
    state: () => /data-state="([^"]*)"/.exec(step.html)?.[1],
    async send(event: string, values: Record<string, string> = {}) {
      const href = actionsOf(step.html)[event];
      assert.ok(href, `the step offers ${event}`);
      const res = await fetch(new URL(href, base), {
        method: 'POST',
        headers: { 'HX-Request': 'true', 'Content-Type': 'application/json', 'If-Match': step.etag, 'Accept-Language': lang },
        body: JSON.stringify(values),
      });
      assert.equal(res.status, 200);
      step.html = await res.text();
      step.etag = etagOf(step.html);
      return step.html;
    },
  };
}

const etagOf = (html: string) => /data-etag="([^"]*)"/.exec(html)![1]!.replaceAll('&quot;', '"');

/** The URL of each action the step offers, where the renderer's journey.js posts it. */
const actionsOf = (html: string): Record<string, string> => JSON.parse(/data-actions="([^"]*)"/.exec(html)![1]!.replaceAll('&quot;', '"'));

const ACCOUNT = { 'account.name': 'Dana Scully', 'account.email': 'dana@example.com' };
const CONTACT = {
  'contact.phone': '+1 202 555 0199',
  'contact.street': '2630 Hegal Place, Apt 42',
  'contact.postcode': '22314',
  'contact.city': 'Alexandria',
  'contact.country': 'United States',
};

describe('J-100 account signup', () => {
  test('the journey list offers it', async () => {
    const html = await (await fetch(`${base}/`)).text();
    assert.match(html, /Account signup/);
    assert.match(html, /<link rel="stylesheet" href="\/assets\/rad.css">/);
    assert.match(html, /<script type="module" src="\/assets\/rad.js">/);
  });

  test('the design system assets are served', async () => {
    for (const asset of ['rad.css', 'rad.js']) assert.equal((await fetch(`${base}/assets/${asset}`)).status, 200, asset);
  });

  test('signs up with contact details', async () => {
    const j = await begin();
    assert.equal(j.state(), 'account-details');
    assert.match(j.step.html, /<rad-form data-step heading="Create your account"[^>]* step="1" steps="3">/);
    assert.match(j.step.html, /<rad-text-field name="account.email" [^>]*required input-type="email" autocomplete="email">/);
    assert.doesNotMatch(j.step.html, /slot="back"/, 'the first step has no Back');

    await j.send('next', ACCOUNT);
    assert.equal(j.state(), 'contact-details');
    assert.match(j.step.html, /<rad-text-field name="contact.phone" [^>]*input-type="tel"/);
    assert.match(j.step.html, /<rad-text-field name="contact.postcode" [^>]*size="short"/);

    await j.send('next', CONTACT);
    assert.equal(j.state(), 'review');
    assert.match(j.step.html, /<rad-summary-list heading="Account"><rad-button slot="action" action="edit-account"/);
    assert.match(j.step.html, /<rad-summary-item label="Email address">dana@example.com<\/rad-summary-item>/);
    assert.match(j.step.html, /<rad-summary-item label="Street address">2630 Hegal Place, Apt 42<\/rad-summary-item>/);

    await j.send('create');
    assert.equal(j.state(), 'welcome');
    assert.match(j.step.html, /data-outcome="success"/);
    assert.match(j.step.html, /<rad-confirmation data-step heading="Setup complete">Welcome aboard, Dana Scully! Your member number is RAD-\d{6}\. A welcome letter is on its way to dana@example.com\.<\/rad-confirmation>/);
  });

  test('going back keeps what was entered', async () => {
    const j = await begin();
    await j.send('next', ACCOUNT);
    await j.send('back');
    assert.equal(j.state(), 'account-details');
    assert.match(j.step.html, /name="account.name" [^>]*value="Dana Scully"/);
    await j.send('next', ACCOUNT);
    await j.send('next', CONTACT);
    await j.send('edit-contact');
    assert.equal(j.state(), 'contact-details');
    assert.match(j.step.html, /name="contact.city" [^>]*value="Alexandria"/);
  });

  test('an invalid email or phone number keeps the person on the step', async () => {
    const j = await begin();
    await j.send('next', { ...ACCOUNT, 'account.email': 'not-an-email' });
    assert.equal(j.state(), 'account-details');
    assert.match(j.step.html, /<rad-notice data-renderer-notice tone="critical">Some details are missing or not valid/);

    await j.send('next', ACCOUNT);
    await j.send('next', { ...CONTACT, 'contact.phone': '12345' });
    assert.equal(j.state(), 'contact-details');
    assert.match(j.step.html, /Some details are missing or not valid/);
    assert.match(j.step.html, /name="contact.street" [^>]*value="2630 Hegal Place, Apt 42"/, 'what was typed stays');
  });

  test('a blank required field gets a field error', async () => {
    const j = await begin();
    assert.match(j.step.html, /<rad-text-field name="account.name" [^>]*required/, 'the browser checks it first');
    await j.send('next', { 'account.name': '', 'account.email': 'dana@example.com' });
    assert.equal(j.state(), 'account-details');
    assert.match(j.step.html, /<rad-notice data-renderer-notice tone="critical">Check the highlighted fields/);
    assert.match(j.step.html, /name="account.name" [^>]*error="Fill in this field."/);
  });

  test('Back and Cancel work with the fields left empty', async () => {
    const j = await begin();
    await j.send('next', ACCOUNT);
    await j.send('back');
    assert.equal(j.state(), 'account-details');
    await j.send('cancel');
    assert.equal(j.state(), 'cancelled');
  });

  test('when the accounts service fails, the person can retry', async () => {
    const j = await begin();
    await j.send('next', { ...ACCOUNT, 'account.email': 'dana@fail.example' });
    await j.send('next', CONTACT);
    await j.send('create');
    assert.equal(j.state(), 'create-failed');
    assert.match(j.step.html, /<rad-notice data-step tone="critical" heading="Account setup error">/);
    await j.send('retry');
    assert.equal(j.state(), 'review');
  });

  test('cancelling ends the journey', async () => {
    const j = await begin();
    await j.send('cancel');
    assert.equal(j.state(), 'cancelled');
    assert.match(j.step.html, /data-outcome="abandoned"/);
    assert.match(j.step.html, /No account was created/);
  });

  test('speaks Swedish', async () => {
    const j = await begin('sv-SE');
    assert.match(j.step.html, /lang="sv"/);
    assert.match(j.step.html, /heading="Skapa ditt konto"/);
    assert.match(j.step.html, />Nästa &gt;<\/rad-button>/);
  });
});
