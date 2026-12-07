// CT-4 builds this (tasks/CT-4.md). Keep the export as it is. Until it is built, the page says so (demo.js).

import { amountText, between, owed, tileMarkup } from './owed.js';
import { makeRunner, runView } from './run.js';

const REDUCED = '(prefers-reduced-motion: reduce)';
const COUNT_UP = 1800;
const UP = 900;
const DOWN = 500;

/** O11's {STATE} and {WORDS} for a view. */
const BUSY = { quiet: [true, false], ready: [false, false], running: [true, true], left: [false, false] };
function wordsOf({ phase, step, of }) {
  if (phase === 'running') return `Claiming ${step} of ${of}`;
  return phase === 'left' ? 'Try again' : 'Claim all';
}

/** N6: the share of the run that has settled, to 4 places, as a plain number. */
function doneOf({ phase, step, of }) {
  return phase === 'running' ? String(Math.round(((step - 1) * 10000) / of) / 10000) : '0';
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function needType(valid, what) {
  if (!valid) throw new TypeError('Invalid type for ' + what);
}

/** Puts the tile on a page (SPEC.md N1 to N12): returns { update(member), destroy() }. */
export function mountClaimTile(options, env) {
  needType(isRecord(options), 'options');
  needType(typeof options.root === 'object' && options.root !== null, 'root');
  needType(typeof options.claim === 'function', 'claim');
  needType(options.ended === undefined || options.ended === null || typeof options.ended === 'function', 'ended');
  const { root, claim, ended } = options;
  const win = env && env.window ? env.window : globalThis.window;
  const reduced = () => win.matchMedia(REDUCED).matches;

  let tile = null; // the elements of the tile on the page, or null when it is not there
  let shows = '0'; // the number the tile shows now
  let goingTo = '0'; // where the number is going
  let frame = null; // the frame the move waits for
  let gone = false;

  function stopFrame() {
    if (frame !== null) win.cancelAnimationFrame(frame);
    frame = null;
  }

  function writeNumber(amount) {
    shows = amount;
    const text = amountText(amount);
    if (tile.num.textContent !== text) tile.num.textContent = text;
  }

  /** N7: a move of the number from what it shows to `to`. */
  function move(to, duration) {
    stopFrame();
    const from = shows;
    goingTo = to;
    if (reduced()) {
      writeNumber(to);
      return;
    }
    writeNumber(from);
    if (from === to) return;
    const start = win.performance.now();
    const step = () => {
      const k = Math.min(1, (win.performance.now() - start) / duration);
      writeNumber(between(from, to, Math.round(10000 * (1 - (1 - k) ** 4))));
      frame = k < 1 ? win.requestAnimationFrame(step) : null;
    };
    frame = win.requestAnimationFrame(step);
  }

  function setAttr(element, name, value) {
    if (value === null) {
      if (element.hasAttribute(name)) element.removeAttribute(name);
    } else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function flip(name) {
    if (reduced()) return;
    tile.ct.setAttribute(name, tile.ct.getAttribute(name) === 'a' ? 'b' : 'a');
  }

  /** N4 to N8, N11: one answer of the runner on the page. */
  function draw(answer) {
    const view = runView(answer.state);
    if (tile === null) {
      root.innerHTML = tileMarkup(view);
      const find = (selector) => root.querySelector(selector);
      tile = { ct: find('.ct'), num: find('.ct-num'), button: find('.ct-claim'), words: find('.ct-words') };
      tile.ct.style.setProperty('--ct-done', doneOf(view));
      root.hidden = false;
      shows = view.amount;
      goingTo = view.amount;
      if (view.amount !== '0') {
        shows = '0';
        move(view.amount, COUNT_UP);
      }
    } else {
      setAttr(tile.ct, 'data-phase', view.phase);
      const [disabled, busy] = BUSY[view.phase];
      setAttr(tile.button, 'aria-disabled', disabled ? 'true' : null);
      setAttr(tile.button, 'aria-busy', busy ? 'true' : null);
      const words = wordsOf(view);
      if (tile.words.textContent !== words) tile.words.textContent = words;
      const done = doneOf(view);
      if (tile.ct.style.getPropertyValue('--ct-done') !== done) tile.ct.style.setProperty('--ct-done', done);
      if (view.amount !== goingTo) move(view.amount, BigInt(view.amount) > BigInt(shows) ? UP : DOWN);
    }
    if (answer.pulse) flip('data-pulse');
    if (answer.burst) flip('data-burst');
    if (answer.ended !== null && typeof ended === 'function') {
      ended({ landed: answer.ended.landed, left: answer.ended.left, amount: answer.ended.amount });
    }
  }

  const newRunner = () => makeRunner({ claim, change: draw });
  let runner = newRunner();

  /** N9, N12: the tile off the page, its run dropped (`also` runs before root is emptied). */
  function takeAway(also) {
    runner.stop();
    stopFrame();
    if (also) also();
    root.innerHTML = '';
    root.hidden = true;
    tile = null;
  }

  /** N10: a click on the button, or inside it, is a press. */
  function heard(event) {
    const target = event.target;
    if (tile === null || !target || typeof target.closest !== 'function') return;
    const button = target.closest('.ct-claim');
    if (button !== null && button === tile.button) runner.press();
  }
  root.addEventListener('click', heard);

  return {
    update(member) {
      if (gone) return;
      if (member === null) {
        takeAway();
        runner = newRunner();
        return;
      }
      const { items } = owed(member);
      runner.owed(items);
    },
    destroy() {
      if (gone) return;
      gone = true;
      takeAway(() => root.removeEventListener('click', heard));
    },
  };
}
