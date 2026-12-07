import test from 'node:test';
import assert from 'node:assert/strict';
import { amountText, between, owed, tileMarkup } from '../../site/claim/owed.js';

// CT-1's own tests of SPEC.md sections 2 and 3, one clause at a time.
const payout = (competition, amount = '100', status = 'claimable') => ({ competition, amount, status });
const day = (pool, d, amount = '100', pending = false) => ({ pool, day: d, amount, pending });
const member = (payouts = [], pools = []) => ({ payouts, pools });

test('O2: what is owed, and what is left out', () => {
  const m = member(
    [payout('a', '1', 'claimable'), payout('b', '2', 'pending'), payout('c', '3', 'claimed'),
      payout('d', '4', 'waiting'), payout('e', '0', 'claimable'), payout('f', '0', 'pending')],
    [day('bugs', '2026-12-01', '5'), day('security', '2026-12-01', '6', true), day('bugs', '2026-12-02', '0'),
      day('security', '2026-12-02', '0', true)],
  );
  assert.deepEqual(owed(m), {
    items: [
      { kind: 'payout', ref: 'factory:a', title: 'A', amount: '1' },
      { kind: 'payout', ref: 'factory:b', title: 'B', amount: '2' },
      { kind: 'pool', ref: 'pool:bugs:2026-12-01', title: 'Bug bounty, 1 Dec 2026', amount: '5' },
      { kind: 'pool', ref: 'pool:security:2026-12-01', title: 'Security bounty, 1 Dec 2026', amount: '6' },
    ],
    total: '14',
  });
  assert.deepEqual(owed(member()), { items: [], total: '0' });
  assert.deepEqual(owed(member([payout('x', '0')], [day('bugs', '2026-01-01', '0')])), { items: [], total: '0' });
});

test('O3: titles', () => {
  const titles = (m) => owed(m).items.map((i) => i.title);
  assert.deepEqual(titles(member([payout('badge-art'), payout('csv-rows'), payout('9-lives'), payout('a-b-c-d'),
    payout('x0')])), ['9 lives', 'A b c d', 'Badge art', 'Csv rows', 'X0']);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pools = months.map((_, i) => day('security', `2030-${String(i + 1).padStart(2, '0')}-0${(i % 9) + 1}`));
  assert.deepEqual(titles(member([], pools)), months.map((m, i) => `Security bounty, ${(i % 9) + 1} ${m} 2030`));
  assert.deepEqual(titles(member([], [day('bugs', '2000-01-31'), day('bugs', '2099-12-10')])),
    ['Bug bounty, 31 Jan 2000', 'Bug bounty, 10 Dec 2099']);
});

test('O4: payouts by competition in code unit order, then pay days oldest first, bugs before security', () => {
  const refs = (m) => owed(m).items.map((i) => i.ref);
  assert.deepEqual(refs(member([payout('b'), payout('a-z'), payout('a'), payout('9'), payout('a0')])),
    ['factory:9', 'factory:a', 'factory:a-z', 'factory:a0', 'factory:b']);
  assert.deepEqual(refs(member([payout('z')], [day('security', '2026-12-05'), day('bugs', '2027-01-01'),
    day('bugs', '2026-12-05'), day('security', '2026-11-30')])),
  ['factory:z', 'pool:security:2026-11-30', 'pool:bugs:2026-12-05', 'pool:security:2026-12-05',
    'pool:bugs:2027-01-01']);
});

test('O5: the total is exact, up to the largest amounts', () => {
  const big = '9'.repeat(30);
  const many = Array.from({ length: 100 }, (_, i) => payout(`c${i}`, big));
  const days = Array.from({ length: 100 }, (_, i) => day(i % 2 ? 'bugs' : 'security',
    `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((Math.floor(i / 12) % 28) + 1).padStart(2, '0')}`, big));
  const total = owed(member(many, days)).total;
  assert.equal(total, (BigInt(big) * 200n).toString());
  assert.equal(total.length, 33);
  assert.equal(owed(member([payout('a', '9007199254740993'), payout('b', '1')])).total, '9007199254740994');
});

test('M1, M2: wrong types, every type before any value', () => {
  for (const m of [null, [], 'x', 5, undefined]) assert.throws(() => owed(m), TypeError);
  const types = [{}, { payouts: [] }, { pools: [] }, member('x', []), member([], {}), member([null], []),
    member([[]], []), member([{ competition: 'a', amount: 100, status: 'claimable' }], []),
    member([{ competition: 'a', amount: '1' }], []), member([], [{ pool: 'bugs', day: '2026-01-01', amount: '1' }]),
    member([], [day('bugs', '2026-01-01', '1', 'true')]), member([], [day('bugs', 20260101, '1')])];
  for (const m of types) assert.throws(() => owed(m), TypeError, JSON.stringify(m));
  assert.throws(() => owed(member([payout('Bad', '-1')], [null])), TypeError, 'the pools\' types before any value');
  const crowd = Array.from({ length: 101 }, (_, i) => payout(`c${i}`));
  assert.throws(() => owed(member(crowd, 'x')), TypeError, 'the pools types before the payouts count');
});

test('M3, M4, M5: refused values', () => {
  const values = [
    member(Array.from({ length: 101 }, (_, i) => payout(`c${i}`))),
    member([payout('-a')]), member([payout('a-')]), member([payout('A')]), member([payout('a_b')]),
    member([payout('a'.repeat(65))]), member([payout('')]),
    member([payout('a', '01')]), member([payout('a', '1.0')]), member([payout('a', '-1')]),
    member([payout('a', '+1')]), member([payout('a', ' 1')]), member([payout('a', '1e3')]),
    member([payout('a', '1'.repeat(31))]), member([payout('a', '')]),
    member([payout('a', '1', 'paid')]), member([payout('a'), payout('a', '2', 'waiting')]),
    member([], Array.from({ length: 101 }, (_, i) => day('bugs', `2026-01-${String((i % 28) + 1).padStart(2, '0')}`
      .replace('2026', String(2000 + Math.floor(i / 28)))))),
    member([], [day('bug', '2026-01-01')]), member([], [day('bugs', '2026-02-29')]),
    member([], [day('bugs', '2026-04-31')]), member([], [day('bugs', '2026-13-01')]),
    member([], [day('bugs', '1999-12-31')]), member([], [day('bugs', '2100-01-01')]),
    member([], [day('bugs', '2026-1-01')]), member([], [day('bugs', '2026-00-10')]),
    member([], [day('bugs', '2026-01-00')]), member([], [day('bugs', '2026-01-01', '00')]),
    member([], [day('bugs', '2026-01-01'), day('bugs', '2026-01-01', '5', true)]),
  ];
  for (const m of values) assert.throws(() => owed(m), RangeError, JSON.stringify(m).slice(0, 80));
  assert.doesNotThrow(() => owed(member([payout('a'.repeat(64)), payout('9')], [day('bugs', '2028-02-29'),
    day('security', '2000-02-29'), day('bugs', '2026-01-01'), day('security', '2026-01-01')])));
  assert.throws(() => owed(member([], [day('bugs', '2100-02-29')])), RangeError);
  assert.doesNotThrow(() => owed(member([payout('a', '1'.repeat(30))])));
});

test('B7c, B7f: other keys ignored; the member left as it was; the answer new', () => {
  const m = member([{ ...payout('a'), note: 'x' }], [{ ...day('bugs', '2026-01-01'), extra: [1] }]);
  m.other = { deep: true };
  const before = structuredClone(m);
  const a = owed(m);
  assert.deepEqual(m, before);
  assert.deepEqual(owed(m), a);
  assert.notEqual(owed(m).items, a.items);
  for (const item of a.items) assert.ok(!m.payouts.includes(item) && !m.pools.includes(item));
  const sorted = member([payout('b'), payout('a')], [day('bugs', '2026-02-01'), day('bugs', '2026-01-01')]);
  owed(sorted);
  assert.deepEqual(sorted.payouts.map((p) => p.competition), ['b', 'a'], 'the lists are not sorted in place');
  assert.deepEqual(sorted.pools.map((p) => p.day), ['2026-02-01', '2026-01-01']);
});

test('O8: groups of three, and only sums', () => {
  const cases = [['0', '0'], ['1', '1'], ['12', '12'], ['123', '123'], ['1234', '1,234'], ['12345', '12,345'],
    ['123456', '123,456'], ['1000000', '1,000,000'], ['9'.repeat(40), `9${',999'.repeat(13)}`]];
  for (const [sum, text] of cases) assert.equal(amountText(sum), text);
  for (const bad of [5, null, undefined, 5n, ['1']]) assert.throws(() => amountText(bad), TypeError, String(bad));
  for (const bad of ['', '01', '1,000', '-1', '1.5', ' 1', '1'.repeat(41), 'abc']) {
    assert.throws(() => amountText(bad), RangeError, bad);
  }
});

test('O9: between, exact, towards zero, never past where it goes', () => {
  assert.equal(between('0', '10', 9999), '9');
  assert.equal(between('10', '0', 9999), '1');
  assert.equal(between('5', '5', 5000), '5');
  assert.equal(between('0', '1', 9999), '0');
  assert.equal(between('1', '0', 9999), '1');
  const big = '9'.repeat(40);
  assert.equal(between('0', big, 10000), big);
  assert.equal(between(big, '0', 10000), '0');
  assert.equal(between('0', big, 5000), (BigInt(big) / 2n).toString());
  assert.equal(between('100', '200', 2500), '125');
  assert.equal(between('200', '100', 2501), '175');
  for (let part = 0; part <= 10000; part += 1250) {
    const up = BigInt(between('3', '1000003', part));
    const down = BigInt(between('1000003', '3', part));
    assert.ok(up >= 3n && up <= 1000003n && down >= 3n && down <= 1000003n);
  }
  assert.throws(() => between('0', 1, 'x'), TypeError);
  assert.throws(() => between('0', '1', Number.NaN), TypeError);
  assert.throws(() => between('0', '1', Number.POSITIVE_INFINITY), TypeError);
  assert.throws(() => between('01', '1', 1), RangeError);
  assert.throws(() => between('0', '1'.repeat(41), 1), RangeError);
  assert.throws(() => between('0', '1', -1), RangeError);
  assert.throws(() => between('0', '1', 10001), RangeError);
  assert.throws(() => between('-1', '1', 0.5), RangeError);
});

test('O10, O11: the four phases and their button', () => {
  const button = (view) => /<button[^>]*>/.exec(tileMarkup(view))[0];
  const words = (view) => /<span class="ct-words">([^<]*)<\/span>/.exec(tileMarkup(view))[1];
  const quiet = { phase: 'quiet', amount: '0', step: 0, of: 0 };
  assert.equal(button(quiet), '<button class="ct-claim hv-btn hv-btn-primary" type="button" aria-disabled="true">');
  assert.equal(words(quiet), 'Claim all');
  const ready = { phase: 'ready', amount: '1', step: 0, of: 0 };
  assert.equal(button(ready), '<button class="ct-claim hv-btn hv-btn-primary" type="button">');
  assert.equal(words(ready), 'Claim all');
  const left = { phase: 'left', amount: '1', step: 0, of: 0 };
  assert.equal(button(left), '<button class="ct-claim hv-btn hv-btn-primary" type="button">');
  assert.equal(words(left), 'Try again');
  for (const [step, of] of [[1, 1], [1, 200], [200, 200], [7, 12]]) {
    const running = { phase: 'running', amount: '0', step, of };
    assert.equal(words(running), `Claiming ${step} of ${of}`);
    assert.ok(button(running).endsWith(' aria-disabled="true" aria-busy="true">'));
  }
  for (const view of [quiet, ready, left]) {
    const markup = tileMarkup(view);
    assert.ok(markup.startsWith(`<div class="ct hv-glass" data-phase="${view.phase}">`));
    assert.ok(!markup.includes('disabled=""') && !markup.includes(' disabled'), 'never disabled');
    assert.ok(!/>\s+</.test(markup), 'nothing between tags');
  }
  const burst = /<span class="ct-burst" aria-hidden="true">(.*)<\/span><\/div>$/.exec(tileMarkup(quiet))[1];
  assert.deepEqual(burst.match(/art\/(\w+)\.svg/g), ['ubai', 'ubai', 'hans', 'ubai', 'ubai', 'hans', 'ubai', 'ubai',
    'hans'].map((c) => `art/${c}.svg`));
  const longest = tileMarkup({ ...ready, amount: '9'.repeat(40) });
  assert.ok(longest.includes(`<b class="ct-num">9${',999'.repeat(13)}</b>`));
});

test('O10: the view, types before values', () => {
  const ok = { phase: 'ready', amount: '5', step: 0, of: 0 };
  for (const v of [null, [], 'ready', { ...ok, phase: 1 }, { ...ok, amount: 5 }, { ...ok, step: '0' },
    { ...ok, of: null }, { ...ok, step: Number.NaN }, { phase: 'ready', amount: '5', step: 0 }]) {
    assert.throws(() => tileMarkup(v), TypeError, JSON.stringify(v));
  }
  const values = [{ ...ok, phase: 'done' }, { ...ok, amount: '05' }, { ...ok, step: 1 }, { ...ok, of: 1 },
    { ...ok, step: 0.5 }, { phase: 'running', amount: '5', step: 0, of: 3 }, { phase: 'running', amount: '5',
      step: 4, of: 3 },
    { phase: 'running', amount: '5', step: 1, of: 201 }, { phase: 'running', amount: '5', step: 1.5, of: 3 },
    { phase: 'running', amount: '5', step: 0, of: 0 }, { phase: 'quiet', amount: '0', step: 1, of: 1 }];
  for (const v of values) assert.throws(() => tileMarkup(v), RangeError, JSON.stringify(v));
  assert.throws(() => tileMarkup({ phase: 'done', amount: '05', step: 'x', of: 0 }), TypeError, 'types first');
  const view = { ...ok, extra: { a: 1 } };
  const before = structuredClone(view);
  tileMarkup(view);
  assert.deepEqual(view, before);
});
