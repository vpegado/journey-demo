// The Rad 98 mapping, schemas and journey agree, and the journey validates against them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compile } from '@journey-atlas/engine';
import { RAD_MAPPING } from '../design-system/src/mapping.ts';
import { DEFINITIONS } from '../src/main.ts';

const dir = fileURLToPath(new URL('../design-system/schemas/', import.meta.url));
const schemas = readdirSync(dir).map((f) => JSON.parse(readFileSync(dir + f, 'utf8')) as { component: string; props: Record<string, unknown>; children?: unknown });

test('every journey validates', () => {
  assert.deepEqual(compile(DEFINITIONS).errors, []);
});

test('every schema has a mapping, and every prop a way to appear', () => {
  for (const schema of schemas) {
    const mapping = RAD_MAPPING[schema.component];
    assert.ok(mapping, `${schema.component} has no mapping`);
    assert.deepEqual(Object.keys(mapping.props).sort(), Object.keys(schema.props).sort(), `${schema.component} props`);
    assert.equal(Boolean(mapping.children), Boolean(schema.children), `${schema.component} children`);
  }
  assert.deepEqual(Object.keys(RAD_MAPPING).sort(), schemas.map((s) => s.component).sort());
});

test('pixel art rows are all as wide', async () => {
  // base.ts needs the DOM's lit only for templates; the art is plain data.
  const source = readFileSync(fileURLToPath(new URL('../design-system/src/base.ts', import.meta.url)), 'utf8');
  const block = /export const ART = \{([\s\S]*?)\} as const;/.exec(source)![1]!;
  for (const [, name, body] of block.matchAll(/(\w+): \[([\s\S]*?)\]/g)) {
    const rows = [...body!.matchAll(/'([^']*)'/g)].map((m) => m[1]!);
    assert.equal(new Set(rows.map((r) => r.length)).size, 1, `${name} rows differ in width`);
  }
});
