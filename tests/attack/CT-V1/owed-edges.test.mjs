import assert from 'node:assert/strict';
import test from 'node:test';
import { between, owed } from '../../../site/claim/owed.js';

// SPEC.md sections 2 and 3: the edges of the member record and of the exact arithmetic.
const payout = (competition, amount = '1', status = 'claimable') => ({ competition, amount, status });
const day = (d, pool = 'bugs', amount = '1') => ({ pool, day: d, amount, pending: false });
const member = (payouts = [], pools = []) => ({ payouts, pools });

test('M3: a competition of 64 characters is taken, 65 is a RangeError; a dash may not end it', () => {
  const name = (n) => 'a'.repeat(n - 1) + 'b';
  assert.equal(owed(member([payout(name(64))])).items[0].ref, `factory:${name(64)}`);
  assert.throws(() => owed(member([payout(name(65))])), RangeError);
  assert.throws(() => owed(member([payout('ab-')])), RangeError);
  assert.equal(owed(member([payout('9')])).items[0].title, '9');
});

test('M4: an amount of 30 digits is taken, 31 is a RangeError', () => {
  assert.equal(owed(member([payout('a', '9'.repeat(30))])).total, '9'.repeat(30));
  assert.throws(() => owed(member([payout('a', '1' + '0'.repeat(30))])), RangeError);
});

test('M5: 29 February in a leap year, the first and last day of the range; not 2100 or 1999', () => {
  const titles = owed(member([], [day('2028-02-29'), day('2000-01-01'), day('2099-12-31')])).items.map((i) => i.title);
  assert.deepEqual(titles, ['Bug bounty, 1 Jan 2000', 'Bug bounty, 29 Feb 2028', 'Bug bounty, 31 Dec 2099']);
  for (const d of ['2026-02-29', '2100-01-01', '1999-12-31', '2000-02-30']) {
    assert.throws(() => owed(member([], [day(d)])), RangeError, d);
  }
});

test('M3: 100 entries in each list are taken, 101 is a RangeError; the same pay day twice is a RangeError', () => {
  const hundred = Array.from({ length: 100 }, (_, i) => payout(`c${i}`, '9'.repeat(30)));
  const days = Array.from({ length: 100 }, (_, i) => day(`2026-${String(1 + (i % 12)).padStart(2, '0')}-`
    + String(1 + Math.floor(i / 12)).padStart(2, '0')));
  assert.equal(owed(member(hundred, days)).items.length, 200);
  assert.throws(() => owed(member([...hundred, payout('z')])), RangeError);
  assert.throws(() => owed(member([], [...days, day('2027-01-01')])), RangeError);
  assert.throws(() => owed(member([], [day('2026-12-04'), day('2026-12-04')])), RangeError);
  assert.doesNotThrow(() => owed(member([], [day('2026-12-04'), day('2026-12-04', 'security')])));
});

test('O5, O9: sums past 2 to the power 53 stay exact, and between moves in both directions', () => {
  assert.equal(owed(member([payout('a', '9007199254740993'), payout('b', '1')])).total, '9007199254740994');
  const big = '9'.repeat(40);
  assert.equal(between('0', big, 1), '9'.repeat(36));
  assert.equal(between(big, '0', 1), '9999' + '0'.repeat(36));
  assert.equal(between(big, '0', 9999), '1' + '0'.repeat(36));
});
