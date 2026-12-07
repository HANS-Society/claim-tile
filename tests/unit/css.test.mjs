import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../../site/claim/tile.css', import.meta.url), 'utf8');

test('K10: the tile keeps the metrics row width', () => {
  assert.ok(CSS.includes('max-width: 540px'));
});
