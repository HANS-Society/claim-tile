import test from 'node:test';
import assert from 'node:assert/strict';
import { mountClaimTile } from '../../site/claim/mount.js';
import { amountText, between } from '../../site/claim/owed.js';
import { states } from '../../site/data/members.js';
import { FRAME_MS, handClaims, makeStage, settle } from '../public/fake-dom.mjs';

// CT-4's own tests of SPEC.md section 6, on the stand-in page (N2).
const member = (key) => structuredClone(states.find((s) => s.key === key).member);
/** A member with `n` claimable payouts of 100 each. */
const many = (n) => ({
  payouts: Array.from({ length: n }, (_, i) => ({ competition: `c${String(i).padStart(3, '0')}`, amount: '100',
    status: 'claimable' })),
  pools: [],
});

function mount({ reduced = false, claim, ended } = {}) {
  const { window, stage } = makeStage({ reduced });
  const hand = handClaims();
  const heard = [];
  const options = { root: stage.root, claim: claim ?? hand.claim, ended: ended ?? ((e) => { heard.push(e); }) };
  const tile = mountClaimTile(options, { window });
  return { stage, tile, hand, heard };
}
const ct = (stage) => stage.find('.ct');
const button = (stage) => stage.find('.ct-claim');
const words = (stage) => stage.find('.ct-words').textContent;
const shown = (stage) => stage.find('.ct-num').textContent;
const done = (stage) => ct(stage).style.getPropertyValue('--ct-done');
const curve = (from, to, k) => amountText(between(from, to, Math.round(10000 * (1 - (1 - k) ** 4))));

test('N1: every option is checked with a TypeError, and nothing happens before', () => {
  const { window, stage } = makeStage();
  const claim = () => true;
  for (const o of [undefined, 'x', 5, [], { root: undefined, claim }, { root: 'div', claim }, { root: stage.root },
    { root: stage.root, claim: {} }, { root: stage.root, claim, ended: 1 }, { root: stage.root, claim, ended: {} }]) {
    assert.throws(() => mountClaimTile(o, { window }), TypeError, JSON.stringify(o));
  }
  assert.equal(stage.listenerCount(), 0);
  for (const ended of [undefined, null, () => {}]) {
    assert.doesNotThrow(() => mountClaimTile({ root: stage.root, claim, ended }, { window }).destroy());
  }
});

test('N1: without env the page\'s own window is used', () => {
  const { window, stage } = makeStage();
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = window;
  try {
    const tile = mountClaimTile({ root: stage.root, claim: () => true });
    tile.update(member('one'));
    assert.equal(stage.frameCount(), 1);
    tile.destroy();
  } finally {
    if (saved) Object.defineProperty(globalThis, 'window', saved);
    else delete globalThis.window;
  }
});

test('N5: a draw that changes nothing writes nothing', async () => {
  const { stage, tile, hand } = mount();
  tile.update(member('five'));
  stage.advance(1800 + FRAME_MS);
  stage.click(button(stage));
  const counts = () => [stage.writes.length, stage.texts.length, stage.styles.length];
  const before = counts();
  stage.click(button(stage));
  tile.update(member('five'));
  assert.deepEqual(counts(), before);
  hand.answer(true);
  await settle();
  assert.equal(stage.writes.length, 1, 'the markup only once');
});

test('N5: the button through the phases, as O11 writes it', async () => {
  const { stage, tile, hand } = mount();
  tile.update(member('one'));
  const b = button(stage);
  assert.deepEqual([b.hasAttribute('aria-disabled'), b.hasAttribute('aria-busy'), words(stage)],
    [false, false, 'Claim all']);
  stage.click(b);
  assert.deepEqual([b.getAttribute('aria-disabled'), b.getAttribute('aria-busy'), words(stage)],
    ['true', 'true', 'Claiming 1 of 1']);
  hand.answer(false);
  await settle();
  assert.deepEqual([b.hasAttribute('aria-disabled'), b.hasAttribute('aria-busy'), words(stage)],
    [false, false, 'Try again']);
  tile.update(member('quiet'));
  assert.deepEqual([b.getAttribute('aria-disabled'), b.hasAttribute('aria-busy'), words(stage)],
    ['true', false, 'Claim all']);
  assert.equal(ct(stage).getAttribute('data-phase'), 'quiet');
  assert.equal(button(stage), b, 'the same button all along');
});

test('N7: a move up after the first draw takes 900 milliseconds on the curve', () => {
  const { stage, tile } = mount();
  tile.update(member('one'));
  stage.advance(1800 + FRAME_MS);
  const from = stage.now;
  tile.update(member('five'));
  const texts = () => stage.texts.filter((t) => t.element === stage.find('.ct-num') && t.at > from);
  stage.advance(900 + FRAME_MS);
  assert.equal(shown(stage), '100,250');
  for (const t of texts()) assert.equal(t.text, curve('3300', '100250', Math.min(1, (t.at - from) / 900)));
  assert.ok(texts().filter((t) => t.at <= from + 900).length > 10, 'frame by frame');
  texts().slice(1).forEach((t, i) => assert.notEqual(t.text, texts()[i].text, 'only a write that changes'));
  assert.equal(stage.frameCount(), 0);
});

test('N7: a move to the number already shown writes nothing', () => {
  const { stage, tile } = mount();
  tile.update(member('one'));
  stage.advance(1800 + FRAME_MS);
  tile.update(member('quiet'));
  stage.advance(200);
  const at = shown(stage);
  const writes = stage.texts.length;
  tile.update(member('quiet'));
  assert.equal(stage.texts.length, writes, 'the same amount: no new move');
  stage.advance(600);
  assert.equal(shown(stage), '0');
  assert.notEqual(at, '0');
});

test('N7: reduced motion is asked when a move would begin', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  stage.advance(300);
  stage.reduced = true;
  tile.update(member('one'));
  assert.equal(shown(stage), '3,300');
  assert.equal(stage.frameCount(), 0, 'the old frame is cancelled and no new one asked');
  stage.reduced = false;
  tile.update(member('five'));
  assert.equal(stage.frameCount(), 1);
  assert.equal(shown(stage), '3,300');
  stage.advance(900 + FRAME_MS);
  assert.equal(shown(stage), '100,250');
});

test('N7: the longest number, exact', () => {
  const { stage, tile } = mount();
  tile.update(member('big'));
  stage.advance(1800 + FRAME_MS);
  assert.equal(shown(stage), '1,234,567,890');
});

test('N8: reduced motion is asked at each pulse', async () => {
  const { stage, tile, hand } = mount();
  tile.update(member('five'));
  stage.click(button(stage));
  stage.reduced = true;
  hand.answer(true);
  await settle();
  assert.equal(ct(stage).hasAttribute('data-pulse'), false);
  stage.reduced = false;
  hand.answer(true);
  await settle();
  assert.equal(ct(stage).getAttribute('data-pulse'), 'a');
  hand.answer(false);
  await settle();
  assert.equal(ct(stage).getAttribute('data-pulse'), 'a', 'a failure does not pulse');
  hand.answer(true);
  await settle();
  assert.equal(ct(stage).getAttribute('data-pulse'), 'b');
});

test('N6: the share to 4 places, as a plain number', async () => {
  const { stage, tile, hand } = mount();
  tile.update(many(7));
  stage.click(button(stage));
  const seen = [done(stage)];
  for (let i = 0; i < 6; i += 1) {
    hand.answer(i % 2 === 0);
    await settle();
    seen.push(done(stage));
  }
  assert.deepEqual(seen, ['0', '0.1429', '0.2857', '0.4286', '0.5714', '0.7143', '0.8571']);
  hand.answer(true);
  await settle();
  assert.equal(done(stage), '0');
});

test('N10: no press while the tile is off the page, and none after destroy', () => {
  const { stage, tile, hand } = mount();
  tile.update(member('five'));
  const old = button(stage);
  tile.update(null);
  stage.click(old);
  stage.click(stage.root);
  assert.equal(hand.asked.length, 0);
  tile.update(member('five'));
  const b = button(stage);
  tile.destroy();
  stage.click(b);
  assert.equal(hand.asked.length, 0);
  const writes = stage.writes.length;
  tile.destroy();
  assert.equal(stage.writes.length, writes, 'a second destroy does nothing');
});

test('N11: ended gets a new record each time, after the draw', async () => {
  const seen = [];
  let stage;
  const { stage: s, tile, hand } = mount({ ended: (e) => { seen.push([e, ct(stage).getAttribute('data-phase')]); } });
  stage = s;
  tile.update(member('one'));
  stage.click(button(stage));
  hand.answer(true);
  await settle();
  tile.update({ payouts: [{ competition: 'tiny-text', amount: '12000', status: 'claimable' }], pools: [] });
  stage.click(button(stage));
  hand.answer(true);
  await settle();
  assert.deepEqual(seen.map(([e]) => e), [{ landed: 1, left: 0, amount: '3300' },
    { landed: 1, left: 0, amount: '12000' }]);
  assert.notEqual(seen[0][0], seen[1][0]);
  assert.deepEqual(seen.map(([, phase]) => phase), ['quiet', 'quiet'], 'drawn before ended is told');
});

test('N9: sign out mid move; the next member counts up from 0 again', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  stage.advance(500);
  tile.update(null);
  assert.equal(stage.frameCount(), 0);
  tile.update(member('one'));
  assert.equal(shown(stage), '0');
  stage.advance(900);
  assert.equal(shown(stage), curve('0', '3300', Math.min(1, 896 / 1800)));
});

test('N9: sign out before any member still empties and hides; update(null) twice is fine', () => {
  const { stage, tile } = mount();
  tile.update(null);
  tile.update(null);
  assert.equal(stage.root.hidden, true);
  assert.equal(stage.root.innerHTML, '');
  tile.update(member('quiet'));
  assert.equal(stage.root.hidden, false);
});

test('N12, N14: destroy from inside the claim: no answer counts, nothing more is asked', async () => {
  let tile;
  let asked = 0;
  const page = mount({ claim: () => { asked += 1; tile.destroy(); return true; } });
  tile = page.tile;
  tile.update(member('five'));
  page.stage.click(button(page.stage));
  await settle();
  assert.equal(asked, 1);
  assert.deepEqual(page.heard, []);
  assert.equal(page.stage.root.hidden, true);
  assert.equal(page.stage.listenerCount(), 0);
});

test('N9: sign out from inside ended leaves the tile off the page', async () => {
  let tile;
  const page = mount({ ended: () => { tile.update(null); } });
  tile = page.tile;
  tile.update(member('one'));
  page.stage.click(button(page.stage));
  page.hand.answer(true);
  await settle();
  assert.equal(page.stage.root.hidden, true);
  assert.equal(page.stage.root.innerHTML, '');
  tile.update(member('one'));
  assert.equal(page.stage.root.hidden, false);
  assert.equal(words(page.stage), 'Claim all');
});

test('N3: a refused member during a run throws and the run goes on', async () => {
  const { stage, tile, hand } = mount();
  tile.update(member('five'));
  stage.click(button(stage));
  assert.throws(() => tile.update({ payouts: 'x', pools: [] }), TypeError);
  assert.throws(() => tile.update(undefined), TypeError);
  hand.answer(true);
  await settle();
  assert.equal(words(stage), 'Claiming 2 of 5');
  assert.equal(hand.asked.length, 2);
});

test('N1: the window of env is used even when the page has one', () => {
  const { window, stage } = makeStage();
  const other = makeStage();
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'window');
  globalThis.window = other.window;
  try {
    const tile = mountClaimTile({ root: stage.root, claim: () => true }, { window });
    tile.update(member('one'));
    assert.deepEqual([stage.frameCount(), other.stage.frameCount()], [1, 0]);
  } finally {
    if (saved) Object.defineProperty(globalThis, 'window', saved);
    else delete globalThis.window;
  }
});

test('N1: a root that is not an object is refused before anything is added to it', () => {
  const { window } = makeStage();
  let added = 0;
  const root = () => {};
  root.addEventListener = () => { added += 1; };
  assert.throws(() => mountClaimTile({ root, claim: () => true }, { window }), TypeError);
  assert.equal(added, 0);
});

test('N7: up or down is from the number shown, not from where the last move was going', () => {
  const { stage, tile } = mount();
  tile.update(member('five'));
  stage.advance(96);
  assert.ok(BigInt(shown(stage).replaceAll(',', '')) < 60000n);
  tile.update({ payouts: [{ competition: 'tiny-text', amount: '60000', status: 'claimable' }], pools: [] });
  stage.advance(500 + FRAME_MS);
  assert.notEqual(shown(stage), '60,000', 'a move up takes 900');
  stage.advance(400);
  assert.equal(shown(stage), '60,000');
});
