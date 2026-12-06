import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRunner, nextRun, runView, startRun } from '../../site/claim/run.js';
import { handClaims, settle } from './fake-dom.mjs';

// SPEC.md section 4. The items are written here by hand, as owed() gives them (O7), so CT-2 needs nothing of CT-1.
const item = (kind, ref, title, amount) => ({ kind, ref, title, amount });
const FIVE = [
  item('payout', 'factory:badge-art', 'Badge art', '9120'),
  item('payout', 'factory:passport-card', 'Passport card', '25380'),
  item('pool', 'pool:bugs:2026-12-04', 'Bug bounty, 4 Dec 2026', '4500'),
  item('pool', 'pool:bugs:2026-12-05', 'Bug bounty, 5 Dec 2026', '1250'),
  item('pool', 'pool:security:2026-12-05', 'Security bounty, 5 Dec 2026', '60000'),
];
const refs = (items) => items.map((i) => i.ref);

/** Feeds the events one after another from a fresh state; returns every answer. */
function play(...events) {
  const answers = [];
  let state = startRun();
  for (const event of events) {
    const answer = nextRun(state, event);
    answers.push(answer);
    state = answer.state;
  }
  return answers;
}
const last = (answers) => answers.at(-1);
const owedEvent = (items = FIVE) => ({ type: 'owed', items: structuredClone(items) });
const press = { type: 'press' };
const landed = (ref) => ({ type: 'landed', ref });
const failed = (ref) => ({ type: 'failed', ref });

test('R2: a new state each time', () => {
  const a = startRun();
  assert.deepEqual(a, { phase: 'quiet', owed: [], run: [], next: 0, landed: [], failed: [] });
  assert.notEqual(startRun(), a);
  assert.notEqual(startRun().owed, a.owed);
});

test('R6, R5: a list from the page shows; nothing starts without a press', () => {
  const [ready] = play(owedEvent());
  assert.deepEqual(ready, { state: { phase: 'ready', owed: FIVE, run: [], next: 0, landed: [], failed: [] },
    claim: null, pulse: false, burst: false, ended: null });
  assert.equal(last(play(owedEvent([]))).state.phase, 'quiet');
});

test('R6: a press with nothing owed changes nothing', () => {
  const state = startRun();
  assert.deepEqual(nextRun(state, press), { state, claim: null, pulse: false, burst: false, ended: null });
});

test('R6: a press starts the run, in the order of the list, with the first claim', () => {
  const answer = last(play(owedEvent(), press));
  assert.deepEqual(answer.state, { phase: 'running', owed: FIVE, run: FIVE, next: 0, landed: [], failed: [] });
  assert.deepEqual(answer.claim, FIVE[0]);
  assert.equal(answer.ended, null);
});

test('R6, R9: a second press while running does nothing', () => {
  const answers = play(owedEvent(), press, press);
  assert.deepEqual(answers[2].state, answers[1].state);
  assert.equal(answers[2].claim, null);
});

test('R6, R7: a claim that lands takes its amount off, pulses, and the next claim follows', () => {
  const answer = last(play(owedEvent(), press, landed(FIVE[0].ref)));
  assert.deepEqual(refs(answer.state.owed), refs(FIVE.slice(1)));
  assert.deepEqual(answer.state.landed, [FIVE[0].ref]);
  assert.equal(answer.state.next, 1);
  assert.equal(answer.pulse, true);
  assert.deepEqual(answer.claim, FIVE[1]);
  assert.deepEqual(runView(answer.state), { phase: 'running', amount: '91130', step: 2, of: 5 });
});

test('R6, R7, R9: a failure does not stop the others and does not pulse', () => {
  const answer = last(play(owedEvent(), press, failed(FIVE[0].ref)));
  assert.deepEqual(answer.state.failed, [FIVE[0].ref]);
  assert.deepEqual(refs(answer.state.owed), refs(FIVE));
  assert.equal(answer.pulse, false);
  assert.deepEqual(answer.claim, FIVE[1]);
});

test('R6: a stale answer changes nothing, running or not', () => {
  const running = play(owedEvent(), press);
  const state = last(running).state;
  for (const event of [landed(FIVE[1].ref), failed(FIVE[4].ref), landed('factory:nope'), landed('')]) {
    assert.deepEqual(nextRun(state, event), { state, claim: null, pulse: false, burst: false, ended: null });
  }
  const ready = last(play(owedEvent())).state;
  assert.deepEqual(nextRun(ready, landed(FIVE[0].ref)).state, ready);
  assert.deepEqual(nextRun(ready, failed(FIVE[0].ref)).state, ready);
});

test('R7: every claim lands: quiet, the burst, and what ended', () => {
  const answer = last(play(owedEvent(), press, ...FIVE.map((i) => landed(i.ref))));
  assert.deepEqual(answer.state, { phase: 'quiet', owed: [], run: FIVE, next: 5, landed: refs(FIVE), failed: [] });
  assert.equal(answer.claim, null);
  assert.equal(answer.burst, true);
  assert.equal(answer.pulse, true);
  assert.deepEqual(answer.ended, { landed: 5, left: 0, amount: '100250' });
  assert.deepEqual(runView(answer.state), { phase: 'quiet', amount: '0', step: 0, of: 0 });
});

test('R7, R5: one fails: left, no burst; Try again claims only what is still owed', () => {
  const events = [owedEvent(), press, landed(FIVE[0].ref), landed(FIVE[1].ref), landed(FIVE[2].ref),
    landed(FIVE[3].ref), failed(FIVE[4].ref)];
  const answers = play(...events);
  const end = last(answers);
  assert.equal(end.state.phase, 'left');
  assert.equal(end.burst, false);
  assert.deepEqual(end.ended, { landed: 4, left: 1, amount: '40250' });
  assert.deepEqual(runView(end.state), { phase: 'left', amount: '60000', step: 0, of: 0 });
  const again = nextRun(end.state, press);
  assert.deepEqual(again.state.run, [FIVE[4]]);
  assert.deepEqual(again.state.failed, []);
  assert.deepEqual(again.claim, FIVE[4]);
  const done = nextRun(again.state, landed(FIVE[4].ref));
  assert.deepEqual(done.ended, { landed: 1, left: 0, amount: '60000' });
  assert.equal(done.burst, true);
});

test('R6, R9: a new list during a run never stops, changes or restarts it', () => {
  const running = last(play(owedEvent(), press, landed(FIVE[0].ref))).state;
  const fresh = [item('payout', 'factory:rank-board', 'Rank board', '3300'), ...FIVE];
  const answer = nextRun(running, owedEvent(fresh));
  assert.equal(answer.state.phase, 'running');
  assert.deepEqual(answer.state.run, FIVE);
  assert.equal(answer.state.next, 1);
  assert.deepEqual(refs(answer.state.owed), refs(fresh.filter((i) => i.ref !== FIVE[0].ref)));
  assert.equal(answer.claim, null);
});

test('R5: after a failure, a list without that ref is ready again', () => {
  const left = last(play(owedEvent(FIVE.slice(0, 2)), press, failed(FIVE[0].ref), landed(FIVE[1].ref))).state;
  assert.equal(left.phase, 'left');
  assert.equal(nextRun(left, owedEvent(FIVE.slice(2))).state.phase, 'ready');
  assert.equal(nextRun(left, owedEvent([])).state.phase, 'quiet');
});

test('R10: the view, exact past 2 to the power 53', () => {
  const big = [item('payout', 'factory:a', 'A', '9007199254740993'), item('pool', 'pool:bugs:2026-12-05', 'B', '1')];
  const state = last(play(owedEvent(big), press)).state;
  assert.deepEqual(runView(state), { phase: 'running', amount: '9007199254740994', step: 1, of: 2 });
  assert.deepEqual(runView(startRun()), { phase: 'quiet', amount: '0', step: 0, of: 0 });
});

test('R3: the state is checked, types before values', () => {
  const ok = () => last(play(owedEvent(), press)).state;
  const types = [null, [], { ...ok(), phase: 1 }, { ...ok(), owed: {} }, { ...ok(), run: [null] },
    { ...ok(), owed: [{ ...FIVE[0], amount: 9120 }] }, { ...ok(), next: '0' }, { ...ok(), next: Number.NaN },
    { ...ok(), landed: [1] }, { ...ok(), failed: 'x' }, { ...ok(), phase: 'done', next: '0' }];
  for (const s of types) assert.throws(() => runView(s), TypeError, JSON.stringify(s));
  const values = [{ ...ok(), phase: 'done' }, { ...ok(), owed: [{ ...FIVE[0], amount: '0' }] },
    { ...ok(), owed: [{ ...FIVE[0], kind: 'gift' }] }, { ...ok(), owed: [{ ...FIVE[0], ref: 'factory:Badge' }] },
    { ...ok(), owed: [{ ...FIVE[2], ref: 'pool:bugs:2026-02-30' }] }, { ...ok(), owed: [{ ...FIVE[0], title: '' }] },
    { ...ok(), owed: [FIVE[0], FIVE[0]] }, { ...ok(), next: 6 }, { ...ok(), next: 0.5 }, { ...ok(), phase: 'ready' },
    { ...ok(), failed: ['factory:nope'] }, { ...ok(), landed: [FIVE[0].ref] },
    { phase: 'ready', owed: [], run: [], next: 0, landed: [], failed: [] }];
  for (const s of values) assert.throws(() => runView(s), RangeError, JSON.stringify(s));
});

test('R4: the event is checked, after the state', () => {
  const state = startRun();
  for (const e of [null, {}, { type: 1 }, { type: 'owed' }, { type: 'owed', items: [1] },
    { type: 'landed' }, { type: 'failed', ref: 5 }]) {
    assert.throws(() => nextRun(state, e), TypeError, JSON.stringify(e));
  }
  for (const e of [{ type: 'retry' }, owedEvent([FIVE[0], FIVE[0]]), owedEvent([{ ...FIVE[0], amount: '01' }])]) {
    assert.throws(() => nextRun(state, e), RangeError, JSON.stringify(e));
  }
  assert.throws(() => nextRun({ ...state, phase: 'done' }, null), RangeError, 'the state comes first');
});

test('B7c, R8: the state and the event are left as they were, and the answer is new', () => {
  const deepFreeze = (v) => {
    if (v && typeof v === 'object') for (const k of Object.keys(v)) deepFreeze(v[k]);
    return Object.freeze(v);
  };
  const state = deepFreeze(last(play(owedEvent(), press)).state);
  const event = deepFreeze(landed(FIVE[0].ref));
  const a = nextRun(state, event);
  assert.notEqual(a.state.owed, state.owed);
  assert.notEqual(a.claim, state.run[1]);
  const b = nextRun(state, event);
  assert.deepEqual(a, b);
  assert.notEqual(a.state, b.state);
  const view = runView(state);
  assert.deepEqual(view, { phase: 'running', amount: '100250', step: 1, of: 5 });
});

test('R11: makeRunner checks its options and calls nothing until asked', () => {
  for (const o of [null, [], {}, { claim() {} }, { change() {} }, { claim: 1, change() {} }]) {
    assert.throws(() => makeRunner(o), TypeError);
  }
  let calls = 0;
  const runner = makeRunner({ claim: () => { calls += 1; }, change: () => { calls += 1; } });
  assert.equal(calls, 0);
  assert.deepEqual(runner.state(), startRun());
});

test('R12, R13: change first, then claim; true lands, anything else fails; one claim at a time', async () => {
  const hand = handClaims();
  const seen = [];
  const runner = makeRunner({ claim: (i) => { seen.push(`claim ${i.ref}`); return hand.claim(i); },
    change: (a) => { seen.push(`change ${a.state.phase} ${a.state.next}`); } });
  assert.equal(runner.owed(structuredClone(FIVE)), undefined);
  assert.equal(runner.press(), undefined);
  assert.deepEqual(seen, ['change ready 0', 'change running 0', `claim ${FIVE[0].ref}`]);
  assert.equal(hand.waiting(), 1);
  for (const answer of [true, 'yes', 1, new Error('down'), true]) {
    hand.answer(answer);
    await settle();
    assert.ok(hand.waiting() <= 1, 'one claim at a time');
  }
  const state = runner.state();
  assert.deepEqual(state.landed, [FIVE[0].ref, FIVE[4].ref]);
  assert.deepEqual(state.failed, [FIVE[1].ref, FIVE[2].ref, FIVE[3].ref]);
  assert.equal(state.phase, 'left');
  assert.deepEqual(hand.asked, FIVE);
});

test('R13: an answer counts only once it settles, never inside the call of claim', async () => {
  const phases = [];
  let inside = false;
  const runner = makeRunner({
    claim: () => { inside = true; const r = true; inside = false; return r; },
    change: (a) => { assert.equal(inside, false); phases.push(a.state.phase); },
  });
  runner.owed([FIVE[0]]);
  runner.press();
  assert.deepEqual(phases, ['ready', 'running']);
  await settle();
  assert.deepEqual(phases, ['ready', 'running', 'quiet']);
});

test('R13: a claim that throws is a failure, and the run goes on', async () => {
  let n = 0;
  const claim = () => {
    n += 1;
    if (n === 1) throw new Error('no');
    return Promise.resolve(true);
  };
  const runner = makeRunner({ claim, change() {} });
  runner.owed(FIVE.slice(0, 2));
  runner.press();
  await settle();
  assert.deepEqual(runner.state().failed, [FIVE[0].ref]);
  assert.deepEqual(runner.state().landed, [FIVE[1].ref]);
});

test('R14: after stop, nothing is fed and nothing is called', async () => {
  const hand = handClaims();
  let changes = 0;
  const runner = makeRunner({ claim: hand.claim, change: () => { changes += 1; } });
  runner.owed(FIVE);
  runner.press();
  runner.stop();
  const before = runner.state();
  hand.answer(true);
  await settle();
  runner.owed([]);
  runner.press();
  runner.stop();
  assert.equal(changes, 2);
  assert.equal(hand.asked.length, 1);
  assert.deepEqual(runner.state(), before);
});

test('R12, R15: a refused list throws and changes nothing; state() is a copy', () => {
  const runner = makeRunner({ claim: () => true, change() {} });
  runner.owed(FIVE.slice(0, 1));
  assert.throws(() => runner.owed([FIVE[0], FIVE[0]]), RangeError);
  const copy = runner.state();
  assert.deepEqual(copy.owed, FIVE.slice(0, 1));
  copy.owed.length = 0;
  assert.equal(runner.state().owed.length, 1);
  assert.notEqual(runner.state(), runner.state());
});
