import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { amountText, between, owed, tileMarkup } from '../../site/claim/owed.js';
import { states } from '../../site/data/members.js';

// SPEC.md sections 2 and 3.
const member = (key) => structuredClone(states.find((s) => s.key === key).member);
const COINS = '<img src="art/ubai.svg" alt=""><img src="art/ubai.svg" alt=""><img src="art/hans.svg" alt="">'.repeat(3);
const tile = (phase, number, state, words) => `<div class="ct hv-glass" data-phase="${phase}">`
  + '<span class="ct-ring" aria-hidden="true"></span>'
  + `<span class="ct-amount"><img class="ct-coin" src="art/ubai.svg" alt=""><b class="ct-num">${number}</b></span>`
  + '<span class="ct-label">Your claimable UBAI</span>'
  + `<button class="ct-claim hv-btn hv-btn-primary" type="button"${state}>`
  + `<span class="ct-fill" aria-hidden="true"></span><span class="ct-words">${words}</span></button>`
  + `<span class="ct-burst" aria-hidden="true">${COINS}</span></div>`;

test('O7: the five rewards of "Five rewards", in their order, and their total', () => {
  assert.deepEqual(owed(member('five')), {
    items: [
      { kind: 'payout', ref: 'factory:badge-art', title: 'Badge art', amount: '9120' },
      { kind: 'payout', ref: 'factory:passport-card', title: 'Passport card', amount: '25380' },
      { kind: 'pool', ref: 'pool:bugs:2026-12-04', title: 'Bug bounty, 4 Dec 2026', amount: '4500' },
      { kind: 'pool', ref: 'pool:bugs:2026-12-05', title: 'Bug bounty, 5 Dec 2026', amount: '1250' },
      { kind: 'pool', ref: 'pool:security:2026-12-05', title: 'Security bounty, 5 Dec 2026', amount: '60000' },
    ],
    total: '100250',
  });
});

test('O2: claimed, waiting and 0 are left out; a pending payout and a pending pay day are owed', () => {
  assert.deepEqual(owed(member('quiet')), { items: [], total: '0' });
  assert.deepEqual(owed({ payouts: [], pools: [] }), { items: [], total: '0' });
  const got = owed({
    payouts: [{ competition: 'a-b', amount: '0', status: 'claimable' },
      { competition: 'c', amount: '7', status: 'pending' }],
    pools: [{ pool: 'bugs', day: '2026-01-01', amount: '0', pending: false },
      { pool: 'security', day: '2026-01-02', amount: '3', pending: true }],
  });
  assert.deepEqual(got.items.map((i) => i.ref), ['factory:c', 'pool:security:2026-01-02']);
  assert.equal(got.total, '10');
});

test('O3: titles from the slug, the pool and the day', () => {
  const got = owed({
    payouts: [{ competition: 'csv-rows', amount: '1', status: 'claimable' },
      { competition: '9-lives', amount: '1', status: 'claimable' }],
    pools: [{ pool: 'security', day: '2028-02-29', amount: '1', pending: false },
      { pool: 'bugs', day: '2030-01-09', amount: '1', pending: false }],
  });
  assert.deepEqual(got.items.map((i) => i.title), ['9 lives', 'Csv rows', 'Security bounty, 29 Feb 2028',
    'Bug bounty, 9 Jan 2030']);
});

test('O4: payouts by competition, then pay days oldest first, bugs before security on the same day', () => {
  const got = owed({
    payouts: [{ competition: 'zeta', amount: '1', status: 'claimable' },
      { competition: 'alpha', amount: '1', status: 'pending' },
      { competition: 'alpha-2', amount: '1', status: 'claimable' }],
    pools: [{ pool: 'security', day: '2026-12-05', amount: '1', pending: false },
      { pool: 'bugs', day: '2026-12-05', amount: '1', pending: false },
      { pool: 'security', day: '2026-11-30', amount: '1', pending: false }],
  });
  assert.deepEqual(got.items.map((i) => i.ref), ['factory:alpha', 'factory:alpha-2', 'factory:zeta',
    'pool:security:2026-11-30', 'pool:bugs:2026-12-05', 'pool:security:2026-12-05']);
});

test('O5: the total is exact past 2 to the power 53', () => {
  const got = owed({ payouts: [{ competition: 'big', amount: '9007199254740993', status: 'claimable' }],
    pools: [{ pool: 'bugs', day: '2026-12-05', amount: '1', pending: false }] });
  assert.equal(got.total, '9007199254740994');
  const nines = '9'.repeat(30);
  assert.equal(owed({ payouts: [{ competition: 'a', amount: nines, status: 'claimable' },
    { competition: 'b', amount: nines, status: 'claimable' }], pools: [] }).total, `1${'9'.repeat(29)}8`);
});

test('M1, M2: a wrong type is a TypeError', () => {
  const ok = () => ({ payouts: [{ competition: 'a', amount: '1', status: 'claimable' }],
    pools: [{ pool: 'bugs', day: '2026-12-05', amount: '1', pending: false }] });
  const bad = [null, [], 'x', { payouts: [] }, { pools: [] }, { ...ok(), payouts: {} },
    { ...ok(), payouts: [null] }, { ...ok(), payouts: [{ competition: 'a', amount: 1, status: 'claimable' }] },
    { ...ok(), pools: [{ pool: 'bugs', day: '2026-12-05', amount: '1', pending: 'no' }] },
    { ...ok(), pools: [{ pool: 'bugs', day: '2026-12-05', amount: '1' }] }];
  for (const m of bad) assert.throws(() => owed(m), TypeError, JSON.stringify(m));
});

test('M3, M4, M5: a refused value is a RangeError, and every type comes first', () => {
  const p = (change) => ({ payouts: [{ competition: 'a', amount: '1', status: 'claimable', ...change }], pools: [] });
  const d = (change) => ({ payouts: [],
    pools: [{ pool: 'bugs', day: '2026-12-05', amount: '1', pending: false, ...change }] });
  const bad = [p({ competition: 'A' }), p({ competition: '-a' }), p({ amount: '01' }), p({ amount: '1.0' }),
    p({ amount: '-1' }), p({ amount: '1'.repeat(31) }), p({ status: 'paid' }), d({ pool: 'ui' }),
    d({ day: '2026-02-29' }),
    d({ day: '1999-12-31' }), d({ day: '2026-1-05' }), d({ amount: ' 1' }),
    { payouts: [{ competition: 'a', amount: '1', status: 'claimable' },
      { competition: 'a', amount: '2', status: 'pending' }],
      pools: [] },
    { payouts: [], pools: [{ pool: 'bugs', day: '2026-12-05', amount: '1', pending: false },
      { pool: 'bugs', day: '2026-12-05', amount: '2', pending: true }] }];
  for (const m of bad) assert.throws(() => owed(m), RangeError, JSON.stringify(m));
  const both = { payouts: [{ competition: 'A', amount: '1', status: 'claimable' }], pools: [{}] };
  assert.throws(() => owed(both), TypeError);
});

test('O8: amounts in groups of three', () => {
  const cases = [['0', '0'], ['999', '999'], ['1000', '1,000'], ['1234', '1,234'], ['100250', '100,250'],
    ['1234567890', '1,234,567,890']];
  for (const [sum, text] of cases) assert.equal(amountText(sum), text);
  assert.throws(() => amountText(5), TypeError);
  assert.throws(() => amountText('05'), RangeError);
});

test('O9: the number on its way, exact, never past where it goes', () => {
  assert.equal(between('0', '10', 5000), '5');
  assert.equal(between('10', '0', 3333), '7');
  assert.equal(between('0', '10', 1), '0');
  assert.equal(between('9', '0', 1), '9');
  assert.equal(between('100250', '90750', 0), '100250');
  assert.equal(between('100250', '90750', 10000), '90750');
  assert.equal(between('0', '90071992547409930', 5000), '45035996273704965');
  assert.throws(() => between(0, '1', 1), TypeError);
  assert.throws(() => between('0', '1', '1'), TypeError);
  assert.throws(() => between('0', '1', 10001), RangeError);
  assert.throws(() => between('0', '1', 0.5), RangeError);
  assert.throws(() => between('x', 1, 1), TypeError, 'types before values');
});

test('O11, O12: the markup of a running tile', () => {
  const want = tile('running', '65,750', ' aria-disabled="true" aria-busy="true"', 'Claiming 3 of 5');
  assert.equal(tileMarkup({ phase: 'running', amount: '65750', step: 3, of: 5 }), want);
});

test('O11: quiet, ready and left', () => {
  assert.equal(tileMarkup({ phase: 'quiet', amount: '0', step: 0, of: 0 }),
    tile('quiet', '0', ' aria-disabled="true"', 'Claim all'));
  assert.equal(tileMarkup({ phase: 'ready', amount: '100250', step: 0, of: 0 }),
    tile('ready', '100,250', '', 'Claim all'));
  assert.equal(tileMarkup({ phase: 'left', amount: '60000', step: 0, of: 0 }), tile('left', '60,000', '', 'Try again'));
});

test('O10: the view is checked, types before values', () => {
  const ok = { phase: 'ready', amount: '1', step: 0, of: 0 };
  const types = [null, [], { ...ok, phase: 1 }, { ...ok, amount: 1 }, { ...ok, step: '0' }, { ...ok, of: Number.NaN }];
  for (const v of types) {
    assert.throws(() => tileMarkup(v), TypeError, JSON.stringify(v));
  }
  const bad = [{ ...ok, phase: 'done' }, { ...ok, amount: '1,000' }, { ...ok, step: 1 }, { ...ok, phase: 'running' },
    { phase: 'running', amount: '1', step: 3, of: 2 }, { phase: 'running', amount: '1', step: 1, of: 201 }];
  for (const v of bad) assert.throws(() => tileMarkup(v), RangeError, JSON.stringify(v));
  assert.throws(() => tileMarkup({ phase: 'done', amount: 5, step: 0, of: 0 }), TypeError);
});

test('O14: every tile in claim/sample.html is tileMarkup of its view', () => {
  const sample = readFileSync(new URL('../../site/claim/sample.html', import.meta.url), 'utf8');
  const tiles = [...sample.matchAll(/<div class="ct hv-glass"[\s\S]*?<\/div>/g)].map((m) => m[0]);
  const views = [{ phase: 'quiet', amount: '0', step: 0, of: 0 }, { phase: 'ready', amount: '100250', step: 0, of: 0 },
    { phase: 'running', amount: '65750', step: 3, of: 5 }, { phase: 'left', amount: '60000', step: 0, of: 0 },
    { phase: 'ready', amount: '1234567890', step: 0, of: 0 }, { phase: 'quiet', amount: '0', step: 0, of: 0 }];
  assert.deepEqual(tiles, views.map((v) => tileMarkup(v)));
});

test('B7c: the member is left as it was, and the answer is new', () => {
  const m = member('five');
  const frozen = Object.freeze({ payouts: Object.freeze(m.payouts.map((p) => Object.freeze(p))),
    pools: Object.freeze(m.pools.map((p) => Object.freeze(p))) });
  const a = owed(frozen);
  const b = owed(frozen);
  assert.deepEqual(a, b);
  assert.notEqual(a.items[0], b.items[0]);
  a.items[0].amount = '1';
  assert.equal(owed(frozen).items[0].amount, '9120');
});
