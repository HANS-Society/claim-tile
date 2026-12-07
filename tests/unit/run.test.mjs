import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRunner, nextRun, runView, startRun } from '../../site/claim/run.js';
import { handClaims, settle } from '../public/fake-dom.mjs';

// CT-2's own tests of SPEC.md section 4: every cell of R6, the checks of R3 and R4, and the runner.
const item = (ref, amount = '100', title = ref) => ({
  kind: ref.startsWith('pool:') ? 'pool' : 'payout', ref, title, amount,
});
const A = item('factory:a', '10');
const B = item('factory:b', '20');
const C = item('pool:bugs:2026-12-04', '30');
const feed = (state, ...events) => events.reduce((step, e) => nextRun(step.state, e), { state });
const owedOf = (...items) => ({ type: 'owed', items });
const PRESS = { type: 'press' };
const landed = (ref) => ({ type: 'landed', ref });
const failed = (ref) => ({ type: 'failed', ref });
/** A state running on `run`, at `next`, with what landed and failed so far. */
const running = (...items) => feed(startRun(), owedOf(...items), PRESS).state;

test('R6: owed while not running: the list without what landed, and the phase of R5', () => {
  let s = nextRun(startRun(), owedOf(A, B)).state;
  assert.deepEqual([s.phase, s.owed], ['ready', [A, B]]);
  s = nextRun(s, owedOf()).state;
  assert.deepEqual([s.phase, s.owed], ['quiet', []]);
  const done = feed(startRun(), owedOf(A, B), PRESS, landed('factory:a'), failed('factory:b')).state;
  assert.deepEqual([done.phase, done.landed, done.failed], ['left', ['factory:a'], ['factory:b']]);
  const again = nextRun(done, owedOf(A, B, C)).state;
  assert.deepEqual([again.phase, again.owed], ['left', [B, C]], 'what landed never comes back');
  assert.deepEqual(nextRun(done, owedOf(C)).state.phase, 'ready', 'the failed one is no longer owed');
  assert.deepEqual(nextRun(done, owedOf()).state.phase, 'quiet');
});

test('R6: owed while running: the list changes, the run goes on', () => {
  const s = running(A, B);
  const step = nextRun(s, owedOf(C, B, A));
  assert.deepEqual([step.state.phase, step.state.run, step.state.next], ['running', [A, B], 0]);
  assert.deepEqual(step.state.owed, [C, B, A]);
  assert.deepEqual([step.claim, step.pulse, step.burst, step.ended], [null, false, false, null]);
  const later = nextRun(nextRun(step.state, landed('factory:a')).state, owedOf(A, B));
  assert.deepEqual(later.state.owed, [B], 'a ref that landed is left out of a new list');
});

test('R6: a press starts a run of what is owed, in its order; a second press does nothing', () => {
  const ready = nextRun(startRun(), owedOf(C, A)).state;
  const step = nextRun(ready, PRESS);
  assert.deepEqual(step.state, { phase: 'running', owed: [C, A], run: [C, A], next: 0, landed: [], failed: [] });
  assert.deepEqual(step.claim, C);
  assert.notEqual(step.claim, step.state.run[0]);
  const second = nextRun(step.state, PRESS);
  assert.deepEqual(second, { state: step.state, claim: null, pulse: false, burst: false, ended: null });
  assert.deepEqual(nextRun(startRun(), PRESS), { state: startRun(), claim: null, pulse: false, burst: false,
    ended: null });
});

test('R6: landed and failed while not running change nothing', () => {
  for (const s of [startRun(), nextRun(startRun(), owedOf(A)).state]) {
    for (const e of [landed('factory:a'), failed('factory:a'), landed(''), failed('x')]) {
      assert.deepEqual(nextRun(s, e), { state: s, claim: null, pulse: false, burst: false, ended: null });
    }
  }
});

test('R6, R7: a landing pulses, takes the item off owed, and the next claim follows', () => {
  const step = nextRun(running(A, B, C), landed('factory:a'));
  assert.deepEqual(step.state, { phase: 'running', owed: [B, C], run: [A, B, C], next: 1, landed: ['factory:a'],
    failed: [] });
  assert.deepEqual([step.claim, step.pulse, step.burst, step.ended], [B, true, false, null]);
  const fail = nextRun(step.state, failed('factory:b'));
  assert.deepEqual(fail.state, { phase: 'running', owed: [B, C], run: [A, B, C], next: 2, landed: ['factory:a'],
    failed: ['factory:b'] });
  assert.deepEqual([fail.claim, fail.pulse, fail.burst, fail.ended], [C, false, false, null]);
});

test('R6: a stale answer changes nothing while running', () => {
  const s = nextRun(running(A, B), landed('factory:a')).state;
  for (const e of [landed('factory:a'), failed('factory:a'), landed('pool:bugs:2026-12-04'), failed('nope'),
    landed(''), landed('FACTORY:B')]) {
    assert.deepEqual(nextRun(s, e), { state: s, claim: null, pulse: false, burst: false, ended: null });
  }
});

test('R7: the end of a run: its phase, the burst and what ended', () => {
  const all = feed(running(A, B, C), landed('factory:a'), landed('factory:b'));
  const end = nextRun(all.state, landed('pool:bugs:2026-12-04'));
  assert.deepEqual(end.state, { phase: 'quiet', owed: [], run: [A, B, C], next: 3,
    landed: ['factory:a', 'factory:b', 'pool:bugs:2026-12-04'], failed: [] });
  assert.deepEqual([end.claim, end.pulse, end.burst, end.ended], [null, true, true,
    { landed: 3, left: 0, amount: '60' }]);
  const some = feed(running(A, B, C), failed('factory:a'), landed('factory:b'));
  const last = nextRun(some.state, failed('pool:bugs:2026-12-04'));
  assert.equal(last.state.phase, 'left');
  assert.deepEqual([last.pulse, last.burst, last.ended], [false, false, { landed: 1, left: 2, amount: '20' }]);
  const none = feed(running(A), failed('factory:a'));
  assert.deepEqual(nextRun(running(A), failed('factory:a')).ended, { landed: 0, left: 1, amount: '0' });
  assert.equal(none.state.phase, 'left');
});

test('R7, R5: a run whose owed changed ends on the phase of the new list', () => {
  const s = feed(running(A, B), owedOf(A, B, C), failed('factory:a')).state;
  const end = nextRun(s, landed('factory:b'));
  assert.deepEqual([end.state.phase, end.state.owed], ['left', [A, C]]);
  const gone = feed(running(A, B), owedOf(B), failed('factory:a')).state;
  const ready = nextRun(gone, landed('factory:b'));
  assert.deepEqual([ready.state.phase, ready.state.owed], ['quiet', []]);
});

test('R7: exact sums past 2 to the power 53', () => {
  const big = '9'.repeat(30);
  const items = Array.from({ length: 200 }, (_, i) => item(`factory:c${i}`, big));
  let step = { state: running(...items) };
  for (const i of items) step = nextRun(step.state, landed(i.ref));
  assert.deepEqual(step.ended, { landed: 200, left: 0, amount: (BigInt(big) * 200n).toString() });
});

test('R10: the view', () => {
  assert.deepEqual(runView(startRun()), { phase: 'quiet', amount: '0', step: 0, of: 0 });
  const s = running(A, B, C);
  assert.deepEqual(runView(s), { phase: 'running', amount: '60', step: 1, of: 3 });
  assert.deepEqual(runView(nextRun(s, landed('factory:a')).state), { phase: 'running', amount: '50', step: 2, of: 3 });
  assert.deepEqual(runView(nextRun(s, failed('factory:a')).state), { phase: 'running', amount: '60', step: 2, of: 3 });
  const end = feed(s, failed('factory:a'), landed('factory:b'), landed('pool:bugs:2026-12-04')).state;
  assert.deepEqual(runView(end), { phase: 'left', amount: '10', step: 0, of: 0 });
  assert.deepEqual(runView(nextRun(startRun(), owedOf(item('factory:x', '9007199254740993'), item('factory:y',
    '1'))).state),
    { phase: 'ready', amount: '9007199254740994', step: 0, of: 0 });
});

test('R1: what an item is', () => {
  const ok = [item('factory:a'), item('factory:9-lives'), item(`factory:${'a'.repeat(64)}`),
    item('pool:bugs:2028-02-29'),
    item('pool:security:2000-01-01'), item('factory:x', '1'.repeat(30)), item('factory:t', '1', 'x'.repeat(80))];
  assert.doesNotThrow(() => nextRun(startRun(), owedOf(...ok)));
  const bad = [{ ...A, kind: 'bounty' }, { ...A, kind: 'pool' }, { ...C, kind: 'payout' }, item('factory:'),
    item('factory:A'), item('factory:-a'), item('fact:a'), item('pool:bug:2026-12-04'), item('pool:bugs:2026-02-29'),
    item('pool:bugs:2026-12-04:x'), item('pool:bugs'), item('pool:bugs:2100-01-01'), item('factory:a', '0'),
    item('factory:a', '01'), item('factory:a', '1'.repeat(31)), item('factory:a', '1', ''),
    item('factory:a', '1', 'x'.repeat(81))];
  for (const b of bad) assert.throws(() => nextRun(startRun(), owedOf(b)), RangeError, JSON.stringify(b));
});

test('R3: the state, types before values', () => {
  const s = running(A, B);
  const types = [null, [], { ...s, phase: 1 }, { ...s, owed: {} }, { ...s, run: null }, { ...s, owed: [null] },
    { ...s, run: [{ ...A, amount: 10 }] }, { ...s, next: '0' }, { ...s, next: Number.NaN }, { ...s, landed: [1] },
    { ...s, failed: 'x' }, { phase: 'quiet', owed: [], run: [], next: 0, landed: [] }];
  for (const t of types) assert.throws(() => nextRun(t, PRESS), TypeError, JSON.stringify(t));
  const values = [{ ...s, phase: 'done' }, { ...s, owed: [{ ...A, amount: '0' }] }, { ...s, next: 2 },
    { ...s, next: -1 }, { ...s, next: 0.5 }, { ...s, phase: 'ready' }, { ...s, owed: [A, A] }, { ...s, run: [A, A] },
    { ...s, landed: ['x', 'x'] }, { ...s, failed: ['factory:z'] }, { ...s, landed: ['factory:a'] },
    { ...startRun(), phase: 'ready' }, { ...startRun(), owed: [A] }, { ...startRun(), phase: 'running' },
    { ...s, owed: Array.from({ length: 201 }, (_, i) => item(`factory:c${i}`)) }];
  for (const v of values) assert.throws(() => nextRun(v, PRESS), RangeError, JSON.stringify(v).slice(0, 90));
  assert.throws(() => nextRun({ ...s, phase: 'done', next: 'x' }, PRESS), TypeError, 'every type first');
  assert.throws(() => runView({ ...s, next: 2 }), RangeError);
  assert.throws(() => runView(null), TypeError);
});

test('R4: the event, after the state', () => {
  const s = startRun();
  for (const e of [null, [], {}, { type: 1 }, { type: 'owed' }, { type: 'owed', items: [null] },
    { type: 'owed', items: [{ ...A, ref: 1 }] }, { type: 'landed' }, { type: 'failed', ref: 5 }]) {
    assert.throws(() => nextRun(s, e), TypeError, JSON.stringify(e));
  }
  for (const e of [{ type: 'claim' }, owedOf(A, A), owedOf({ ...A, amount: '0' }),
    owedOf(...Array.from({ length: 201 }, (_, i) => item(`factory:c${i}`)))]) {
    assert.throws(() => nextRun(s, e), RangeError, JSON.stringify(e).slice(0, 90));
  }
  assert.throws(() => nextRun({ ...s, next: 1 }, null), RangeError, 'the state before the event');
  assert.doesNotThrow(() => nextRun(s, { type: 'press', items: 5, ref: 1 }), 'keys of other types are not read');
  assert.doesNotThrow(() => nextRun(s, { type: 'landed', ref: 'anything at all', items: null }));
});

test('B7c, R8: new answers; the state and event left as they were', () => {
  const s = running(A, B);
  const e = owedOf(A, B, C);
  const copies = [structuredClone(s), structuredClone(e)];
  const step = nextRun(s, e);
  assert.deepEqual([s, e], copies);
  assert.notEqual(step.state, s);
  assert.notEqual(step.state.run, s.run);
  assert.ok(step.state.owed.every((i) => !e.items.includes(i)));
  const end = nextRun(nextRun(s, landed('factory:a')).state, landed('factory:b'));
  assert.notEqual(end.ended, null);
  assert.notEqual(startRun(), startRun());
});

test('R11: the runner checks its options', () => {
  const change = () => {};
  for (const o of [null, [], 'x', {}, { claim: () => true }, { change }, { claim: 1, change }, { claim: () => true,
    change: 'x' }]) {
    assert.throws(() => makeRunner(o), TypeError, JSON.stringify(o));
  }
  assert.deepEqual(makeRunner({ claim: () => true, change }).state(), startRun());
});

test('R12, R13: a run through the runner, with a value that is not a promise and a claim that throws', async () => {
  const calls = [];
  const answers = new Map([['factory:a', true], ['factory:b', 'yes']]);
  const runner = makeRunner({
    claim: (i) => {
      calls.push(['claim', i.ref]);
      if (i.ref === 'pool:bugs:2026-12-04') throw new Error('down');
      return answers.get(i.ref);
    },
    change: (answer) => calls.push(['change', answer.state.phase, answer.state.next]),
  });
  runner.owed([A, B, C]);
  runner.press();
  assert.deepEqual(calls, [['change', 'ready', 0], ['change', 'running', 0], ['claim', 'factory:a']],
    'nothing is fed inside the call of claim');
  await settle();
  assert.deepEqual(calls.slice(3), [['change', 'running', 1], ['claim', 'factory:b'], ['change', 'running', 2],
    ['claim', 'pool:bugs:2026-12-04'], ['change', 'left', 3]]);
  assert.deepEqual(runner.state().landed, ['factory:a']);
  assert.deepEqual(runner.state().failed, ['factory:b', 'pool:bugs:2026-12-04']);
});

test('R13: only exactly true lands', async () => {
  for (const value of [1, 'true', {}, [true], null, undefined]) {
    const hand = handClaims();
    const runner = makeRunner({ claim: hand.claim, change: () => {} });
    runner.owed([A]);
    runner.press();
    hand.answer(value);
    await settle();
    assert.deepEqual(runner.state().failed, ['factory:a'], String(value));
  }
});

test('R14: stop during a run: the answer is ignored, nothing is called again', async () => {
  const hand = handClaims();
  let changes = 0;
  const runner = makeRunner({ claim: hand.claim, change: () => { changes += 1; } });
  runner.owed([A, B]);
  runner.press();
  runner.stop();
  runner.stop();
  hand.answer(true);
  await settle();
  runner.owed([C]);
  runner.press();
  assert.equal(changes, 2);
  assert.equal(hand.asked.length, 1);
  assert.deepEqual(runner.state().next, 0);
});

test('R15: state() is a new copy each time', () => {
  const runner = makeRunner({ claim: () => new Promise(() => {}), change: () => {} });
  runner.owed([A]);
  const a = runner.state();
  a.owed.push(B);
  a.owed[0].amount = '1';
  assert.deepEqual(runner.state().owed, [A]);
  assert.notEqual(runner.state(), runner.state());
});

test('R14: a stop from inside change sends no claim', () => {
  const hand = handClaims();
  const runner = makeRunner({ claim: hand.claim, change: (answer) => { if (answer.claim) runner.stop(); } });
  runner.owed([A]);
  runner.press();
  assert.equal(hand.asked.length, 0);
});

test('R12, R13: what change or claim does to what it is given does not touch the run', async () => {
  const runner = makeRunner({
    claim: (i) => { i.ref = 'factory:zzz'; return true; },
    change: (answer) => { answer.state.owed.length = 0; answer.state.next = 99; },
  });
  runner.owed([A, B]);
  runner.press();
  await settle();
  assert.deepEqual(runner.state().landed, ['factory:a', 'factory:b']);
});

test('R6: Try again starts a new run with failed emptied, of what is still owed', () => {
  const left = feed(running(A, B), failed('factory:a'), landed('factory:b')).state;
  assert.deepEqual([left.phase, left.failed, left.owed], ['left', ['factory:a'], [A]]);
  const again = nextRun(left, PRESS);
  assert.deepEqual(again.state, { phase: 'running', owed: [A], run: [A], next: 0, landed: ['factory:b'], failed: [] });
  assert.deepEqual(again.claim, A);
  const end = nextRun(again.state, landed('factory:a'));
  assert.deepEqual([end.state.phase, end.burst, end.ended], ['quiet', true, { landed: 1, left: 0, amount: '10' }]);
});
