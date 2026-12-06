import test from 'node:test';
import assert from 'node:assert/strict';
import { mountClaimTile } from '../../site/claim/mount.js';
import { amountText, between, tileMarkup } from '../../site/claim/owed.js';
import { states } from '../../site/data/members.js';
import { FRAME_MS, handClaims, makeStage, settle } from './fake-dom.mjs';

// SPEC.md section 6, on the stand-in page of fake-dom.mjs (N2).
const member = (key) => structuredClone(states.find((s) => s.key === key).member);
const REFS = ['factory:badge-art', 'factory:passport-card', 'pool:bugs:2026-12-04', 'pool:bugs:2026-12-05',
  'pool:security:2026-12-05'];

/** A page with the tile mounted on it: { stage, tile, hand, ended }. */
function mount({ reduced = false, withEnded = true } = {}) {
  const { window, stage } = makeStage({ reduced });
  const hand = handClaims();
  const ended = [];
  const options = { root: stage.root, claim: hand.claim };
  if (withEnded) options.ended = (e) => { ended.push(e); };
  const tile = mountClaimTile(options, { window });
  return { stage, tile, hand, ended };
}
const ct = (stage) => stage.find('.ct');
const button = (stage) => stage.find('.ct-claim');
const words = (stage) => stage.find('.ct-words').textContent;
const shown = (stage) => stage.find('.ct-num').textContent;
const done = (stage) => ct(stage).style.getPropertyValue('--ct-done');
const numTexts = (stage) => stage.texts.filter((t) => t.element === stage.find('.ct-num'));

/** Mounts, shows "Five rewards", lets the count up end and presses: the first claim is on its way. */
function running(options) {
  const page = mount(options);
  page.tile.update(member('five'));
  page.stage.advance(1800 + FRAME_MS);
  page.stage.click(page.stage.find('.ct-words'));
  return page;
}

test('N1: the options are checked, before anything else', () => {
  const { window, stage } = makeStage();
  const bad = [null, [], { claim() {} }, { root: null, claim() {} }, { root: stage.root },
    { root: stage.root, claim: 'x' }, { root: stage.root, claim() {}, ended: 'x' }];
  for (const o of bad) assert.throws(() => mountClaimTile(o, { window }), TypeError);
  assert.equal(stage.listenerCount(), 0);
  assert.equal(stage.writes.length, 0);
});

test('N1: one click listener on root, and nothing drawn until update', () => {
  const { stage, hand } = mount();
  assert.equal(stage.listenerCount(), 1);
  assert.equal(stage.writes.length, 0);
  assert.equal(stage.root.hidden, true);
  assert.equal(stage.frameCount(), 0);
  stage.click(stage.root);
  assert.equal(hand.asked.length, 0);
});

test('N4: the first draw writes the markup once, shows the tile, and counts up from 0', () => {
  const { stage, tile } = mount();
  assert.equal(tile.update(member('five')), undefined);
  assert.deepEqual(stage.writes, [tileMarkup({ phase: 'ready', amount: '100250', step: 0, of: 0 })]);
  assert.equal(stage.root.hidden, false);
  assert.equal(done(stage), '0');
  assert.equal(shown(stage), '0');
  assert.equal(stage.frameCount(), 1);
});

test('N7: the count up takes 1,800 milliseconds on the kit\'s curve, one frame at a time', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  stage.advance(1800 + FRAME_MS);
  const texts = numTexts(stage);
  assert.equal(texts[0].text, '0');
  for (const t of texts.slice(1)) {
    const k = Math.min(1, t.at / 1800);
    assert.equal(t.text, amountText(between('0', '100250', Math.round(10000 * (1 - (1 - k) ** 4)))), `at ${t.at}`);
  }
  for (let i = 1; i < texts.length; i += 1) assert.notEqual(texts[i].text, texts[i - 1].text, 'a write that changes');
  assert.equal(shown(stage), '100,250');
  assert.equal(stage.frameCount(), 0, 'no more frames');
  assert.equal(stage.writes.length, 1);
});

test('N4, D9: with nothing to claim the tile shows, quiet, with 0, and its button cannot be pressed', () => {
  const { stage, tile, hand } = mount();
  tile.update(member('quiet'));
  assert.deepEqual(stage.writes, [tileMarkup({ phase: 'quiet', amount: '0', step: 0, of: 0 })]);
  assert.equal(stage.root.hidden, false);
  assert.equal(numTexts(stage).length, 0);
  stage.click(button(stage));
  assert.equal(hand.asked.length, 0);
});

test('N10, N5: a press runs the claims; the tile changes in place', () => {
  const { stage, hand } = running();
  const b = button(stage);
  assert.deepEqual(hand.asked.map((i) => i.ref), [REFS[0]]);
  assert.equal(ct(stage).getAttribute('data-phase'), 'running');
  assert.equal(b.getAttribute('aria-disabled'), 'true');
  assert.equal(b.getAttribute('aria-busy'), 'true');
  assert.equal(words(stage), 'Claiming 1 of 5');
  assert.equal(done(stage), '0');
  assert.equal(stage.writes.length, 1, 'no markup written after the first draw');
  assert.equal(button(stage), b, 'the same button');
});

test('N10: only a click on the button presses, and a press while running does nothing', () => {
  const { stage, tile, hand } = mount();
  tile.update(member('five'));
  for (const type of ['focusin', 'keydown', 'pointerdown', 'pointerup']) stage.fire(button(stage), type);
  stage.click(stage.find('.ct-label'));
  stage.click(ct(stage));
  stage.advance(2000);
  assert.equal(hand.asked.length, 0);
  stage.click(button(stage));
  stage.click(button(stage));
  stage.click(stage.find('.ct-fill'));
  assert.equal(hand.asked.length, 1);
});

test('N7, N8, N6: a claim that lands rolls the number down in 500 milliseconds and pulses', async () => {
  const { stage, hand } = running();
  hand.answer(true);
  await settle();
  assert.equal(ct(stage).getAttribute('data-pulse'), 'a');
  assert.equal(words(stage), 'Claiming 2 of 5');
  assert.equal(done(stage), '0.2');
  assert.deepEqual(hand.asked.map((i) => i.ref), REFS.slice(0, 2));
  const from = stage.now;
  stage.advance(250);
  const half = BigInt(shown(stage).replaceAll(',', ''));
  assert.ok(half < 100250n && half > 91130n, `on its way: ${half}`);
  stage.advance(250 + FRAME_MS);
  assert.equal(shown(stage), '91,130');
  assert.equal(stage.frameCount(), 0);
  for (const t of numTexts(stage).filter((x) => x.at > from)) {
    const k = Math.min(1, (t.at - from) / 500);
    assert.equal(t.text, amountText(between('100250', '91130', Math.round(10000 * (1 - (1 - k) ** 4)))));
  }
  hand.answer(true);
  await settle();
  assert.equal(ct(stage).getAttribute('data-pulse'), 'b');
});

test('N8, N11: every claim lands: quiet, the burst, and ended', async () => {
  const { stage, hand, ended } = running();
  for (let i = 0; i < 5; i += 1) {
    hand.answer(true);
    await settle();
    stage.advance(500 + FRAME_MS);
  }
  assert.equal(ct(stage).getAttribute('data-phase'), 'quiet');
  assert.equal(ct(stage).getAttribute('data-burst'), 'a');
  assert.equal(ct(stage).getAttribute('data-pulse'), 'a');
  assert.equal(button(stage).getAttribute('aria-disabled'), 'true');
  assert.equal(button(stage).hasAttribute('aria-busy'), false);
  assert.equal(words(stage), 'Claim all');
  assert.equal(done(stage), '0');
  assert.equal(shown(stage), '0');
  assert.deepEqual(ended, [{ landed: 5, left: 0, amount: '100250' }]);
});

test('N11, N5: one fails: Try again, no burst; the second press claims only that one', async () => {
  const { stage, hand, ended } = running();
  for (const answer of [true, true, true, true, false]) {
    hand.answer(answer);
    await settle();
  }
  stage.advance(500 + FRAME_MS);
  assert.equal(ct(stage).getAttribute('data-phase'), 'left');
  assert.equal(ct(stage).hasAttribute('data-burst'), false);
  assert.equal(button(stage).hasAttribute('aria-disabled'), false);
  assert.equal(button(stage).hasAttribute('aria-busy'), false);
  assert.equal(words(stage), 'Try again');
  assert.equal(shown(stage), '60,000');
  assert.deepEqual(ended, [{ landed: 4, left: 1, amount: '40250' }]);
  stage.click(button(stage));
  assert.deepEqual(hand.asked.at(-1).ref, REFS[4]);
  assert.equal(words(stage), 'Claiming 1 of 1');
  hand.answer(true);
  await settle();
  assert.equal(ct(stage).getAttribute('data-burst'), 'a');
  assert.deepEqual(ended.at(-1), { landed: 1, left: 0, amount: '60000' });
});

test('N6: the share of the run that has settled, to 4 places', async () => {
  const { stage, tile, hand } = mount();
  const three = member('five');
  three.pools = [];
  three.payouts.push({ competition: 'rank-board', amount: '3300', status: 'claimable' });
  tile.update(three);
  stage.click(button(stage));
  hand.answer(false);
  await settle();
  assert.equal(done(stage), '0.3333');
  hand.answer(true);
  await settle();
  assert.equal(done(stage), '0.6667');
});

test('N3, R9: a new list during a run changes the number, never the run', async () => {
  const { stage, tile, hand } = running();
  const more = member('five');
  more.payouts.push({ competition: 'rank-board', amount: '3300', status: 'claimable' });
  tile.update(more);
  assert.equal(words(stage), 'Claiming 1 of 5');
  assert.equal(hand.asked.length, 1);
  stage.advance(900 + FRAME_MS);
  assert.equal(shown(stage), '103,550');
  hand.answer(true);
  await settle();
  assert.deepEqual(hand.asked.map((i) => i.ref), REFS.slice(0, 2));
});

test('N7: a new move starts from the number shown and cancels the frame the last one waits for', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  stage.advance(400);
  const at = shown(stage);
  tile.update(member('one'));
  assert.equal(stage.frameCount(), 1);
  assert.equal(shown(stage), at);
  stage.advance(500 + FRAME_MS);
  assert.equal(shown(stage), '3,300');
});

test('N3: a member that breaks section 2 throws, and nothing changed', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  const writes = stage.writes.length;
  assert.throws(() => tile.update({ payouts: [{ competition: 'a', amount: 5, status: 'claimable' }], pools: [] }),
    TypeError);
  assert.equal(stage.writes.length, writes);
  assert.equal(ct(stage).getAttribute('data-phase'), 'ready');
});

test('N9: sign out empties and hides the tile and drops the run; the next member is a first draw', async () => {
  const { stage, tile, hand, ended } = running();
  tile.update(null);
  assert.equal(stage.root.innerHTML, '');
  assert.equal(stage.root.hidden, true);
  assert.equal(stage.frameCount(), 0);
  hand.answer(true);
  await settle();
  assert.equal(hand.asked.length, 1);
  assert.deepEqual(ended, []);
  tile.update(member('one'));
  assert.equal(stage.writes.at(-1), tileMarkup({ phase: 'ready', amount: '3300', step: 0, of: 0 }));
  assert.equal(stage.root.hidden, false);
  stage.click(button(stage));
  assert.equal(hand.asked.at(-1).ref, 'factory:rank-board');
});

test('N12: destroy takes everything away, once', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  tile.destroy();
  assert.equal(stage.listenerCount(), 0);
  assert.equal(stage.frameCount(), 0);
  assert.equal(stage.root.innerHTML, '');
  assert.equal(stage.root.hidden, true);
  const writes = stage.writes.length;
  tile.update(member('one'));
  tile.destroy();
  assert.equal(stage.writes.length, writes);
  assert.equal(stage.root.hidden, true);
});

test('N7, N8: with reduced motion, the number is at its value at once and nothing pulses or bursts', async () => {
  const { stage, hand } = running({ reduced: true });
  assert.equal(shown(stage), '100,250');
  assert.equal(stage.frameCount(), 0);
  for (let i = 0; i < 5; i += 1) {
    hand.answer(true);
    await settle();
  }
  assert.equal(shown(stage), '0');
  assert.equal(stage.frameCount(), 0);
  assert.equal(ct(stage).hasAttribute('data-pulse'), false);
  assert.equal(ct(stage).hasAttribute('data-burst'), false);
});

test('N1, N11: ended is optional', async () => {
  const { stage, hand } = running({ withEnded: false });
  for (let i = 0; i < 5; i += 1) {
    hand.answer(true);
    await settle();
  }
  assert.equal(ct(stage).getAttribute('data-phase'), 'quiet');
});

test('N13: no console output and no timer', async () => {
  const names = ['log', 'info', 'warn', 'error', 'debug'];
  const saved = Object.fromEntries(names.map((n) => [n, console[n]]));
  const timers = { setTimeout: globalThis.setTimeout, setInterval: globalThis.setInterval };
  const heard = [];
  try {
    for (const n of names) console[n] = (...a) => { heard.push(`console.${n} ${a.join(' ')}`); };
    const spy = (name, f) => (...a) => {
      if (/site\/claim\//.test(new Error().stack)) heard.push(name);
      return f(...a);
    };
    globalThis.setTimeout = spy('setTimeout', timers.setTimeout);
    globalThis.setInterval = spy('setInterval', timers.setInterval);
    const { stage, hand, tile } = running();
    for (const answer of [true, false, true, true, true]) {
      hand.answer(answer);
      await settle();
      stage.advance(500);
    }
    tile.update(null);
    tile.destroy();
  } finally {
    Object.assign(console, saved);
    Object.assign(globalThis, timers);
  }
  assert.deepEqual(heard, []);
});
