import test from 'node:test';
import assert from 'node:assert/strict';
import { startRun } from '../../site/claim/run.js';

test('R2: the state before anything happened', () => {
  assert.equal(startRun().phase, 'quiet');
});
