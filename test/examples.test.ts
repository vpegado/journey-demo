// J-100's example contexts are what their names say, so a preview with one shows the step it is for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { JsonObject } from '@journey-atlas/engine';
import { guards, services } from '../src/handlers.ts';

const accountIsValid = guards.accountIsValid!;
const contactIsValid = guards.contactIsValid!;
const create = (ctx: JsonObject) => services['accounts.create']!(ctx, new AbortController().signal);

const journey = JSON.parse(readFileSync(new URL('../journeys/J-100.json', import.meta.url), 'utf8')) as { examples: Record<string, JsonObject> };
const { examples } = journey;

test('the filled-in examples pass both guards', () => {
  for (const name of ['filled-in', 'created', 'creation-fails']) {
    assert.ok(accountIsValid(examples[name]!), `${name}: account`);
    assert.ok(contactIsValid(examples[name]!), `${name}: contact`);
  }
});

test('the empty example passes neither guard', () => {
  assert.ok(!accountIsValid(examples.empty!));
  assert.ok(!contactIsValid(examples.empty!));
});

test('the accounts service fails for creation-fails and succeeds for filled-in', async () => {
  await assert.rejects(create(examples['creation-fails']!));
  const created = (await create(examples['filled-in']!)) as { account: { id: string } };
  assert.match(created.account.id, /^RAD-\d{6}$/);
});

test('the created example has a member number like the service gives', () => {
  assert.match(String((examples.created!.account as JsonObject).id), /^RAD-\d{6}$/);
});
