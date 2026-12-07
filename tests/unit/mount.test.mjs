import test from 'node:test';
import assert from 'node:assert/strict';
import { mountClaimTile } from '../../site/claim/mount.js';
import { makeStage } from '../public/fake-dom.mjs';

test('N1: options is a record', () => {
  const { window } = makeStage();
  assert.throws(() => mountClaimTile(null, { window }), TypeError);
});
