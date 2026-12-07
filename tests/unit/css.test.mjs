import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// CT-3's own tests: the D and L rules of SPEC.md section 5 that the file states in words a test can read.
const CSS = readFileSync(new URL('../../site/claim/tile.css', import.meta.url), 'utf8');
const CALM_NONE = (within) => within.length === 0;
const PHONE = '(max-width:640px)';
const REDUCED = '@media(prefers-reduced-motion:reduce)';

/** The rules: { selectors, decls: Map, within: [at-rule preludes, spaces taken out] }, comments taken out. */
function read(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const rules = [];
  const frames = new Map();
  const walk = (body, within, frame) => {
    let i = 0;
    while (i < body.length) {
      const open = body.indexOf('{', i);
      if (open < 0) return;
      const prelude = body.slice(i, open).trim();
      let depth = 0;
      let end = open;
      for (; end < body.length; end += 1) {
        if (body[end] === '{') depth += 1;
        else if (body[end] === '}' && (depth -= 1) === 0) break;
      }
      const inner = body.slice(open + 1, end);
      if (prelude.startsWith('@keyframes')) {
        const name = prelude.slice(10).trim();
        frames.set(name, []);
        walk(inner, within, name);
      } else if (prelude.startsWith('@')) walk(inner, [...within, prelude.replace(/\s+/g, '')], null);
      else {
        const decls = new Map(inner.split(';').map((d) => d.trim()).filter(Boolean)
          .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim().replace(/\s+/g, ' ')]));
        const selectors = prelude.split(',').map((x) => x.trim().replace(/\s+/g, ' '));
        if (frame) frames.get(frame).push({ at: prelude, decls });
        else rules.push({ selectors, decls, within });
      }
      i = end + 1;
    }
  };
  walk(text, [], null);
  return { rules, frames };
}
const sheet = read(CSS);
/** The last value `prop` gets for `selector`, in rules whose at-rules all pass `where`. */
function get(selector, prop, where = (within) => within.length === 0) {
  const found = sheet.rules.filter((r) => r.selectors.includes(selector) && where(r.within) && r.decls.has(prop));
  return found.at(-1)?.decls.get(prop);
}
const phone = (within) => within.length === 1 && within[0] === `@media${PHONE}`;
/** An animation value as { name, ms, delay, rest }: times in milliseconds. */
function motion(value) {
  const words = value.replace(/var\([^)]*\)/g, (v) => v.replace(/\s/g, '')).split(' ');
  const times = words.filter((w) => /^(?:\d*\.)?\d+m?s$/.test(w))
    .map((w) => (w.endsWith('ms') ? Number.parseFloat(w) : Number.parseFloat(w) * 1000));
  const rest = words.filter((w) => !/^(?:\d*\.)?\d+m?s$/.test(w));
  return { name: rest[0], ms: times[0], delay: times[1] ?? 0, rest: rest.slice(1) };
}
/** The frames of the @keyframes an animation names, as { at: decls }. */
const framesOf = (value) => Object.fromEntries(sheet.frames.get(motion(value).name)
  .flatMap((f) => f.at.split(',').map((at) => [at.trim(), Object.fromEntries(f.decls)])));

/** A padding or margin shorthand as its four sides. */
function box(value) {
  const [a, b = a, c = a, d = b] = (value ?? '').split(' ');
  return [a, b, c, d].join(' ');
}

const top = CALM_NONE;
const reduced = (within) => within.length === 1 && within[0] === REDUCED;
const phaseOf = (phase, rest = '') => `.ct[data-phase="${phase}"]${rest}`;

test('D1, D2: under the metrics, the metrics\' corners and padding; a soft light at the edge when owed', () => {
  assert.equal(get('.ct', 'margin-top'), '12px');
  assert.equal(get('.ct', 'border-radius'), '20px');
  assert.equal(box(get('.ct', 'padding')), '16px 18px 16px 18px');
  const glow = get('.ct:not([data-phase="quiet"])', 'box-shadow');
  assert.ok(glow.startsWith('inset 0 1px 0 rgba(235, 244, 255, .24), inset 0 -1px 0 rgba(235, 244, 255, .05), '
    + 'inset 0 0 24px rgba(120, 170, 255, .07), 0 18px 40px -22px rgba(0, 0, 0, .8)'), 'the glass\'s four first');
  assert.ok(glow.endsWith('0 0 0 1px var(--hv-line-2), 0 0 26px rgba(98, 160, 255, .25)'));
});

test('D3 to D5: the coin, the number and the label', () => {
  assert.equal(get('.ct-coin', 'width'), '22px');
  assert.equal(get('.ct-amount', 'gap'), '8px');
  assert.equal(get('.ct-label', 'margin-top'), '4px');
  const font = get('.ct-num', 'font');
  for (const part of ['600', '24px', 'var(--hv-display)']) assert.ok(font.includes(part), font);
  assert.equal(get('.ct-num', 'letter-spacing'), '-.02em');
  assert.equal(get('.ct-num', 'font-variant-numeric'), 'tabular-nums');
  assert.equal(get('.ct-num', 'white-space'), 'nowrap');
  assert.equal(get('.ct-num', 'color'), 'var(--hv-amount)');
  assert.equal(get('.ct-num', 'text-shadow'), '0 0 22px rgba(140, 190, 255, .35)');
  assert.equal(get(phaseOf('quiet', ' .ct-num'), 'color'), 'var(--hv-muted)');
  assert.equal(get(phaseOf('quiet', ' .ct-num'), 'text-shadow'), 'none');
  assert.equal(get('.ct-label', 'font-size'), '12.5px');
  assert.equal(get('.ct-label', 'color'), 'var(--hv-dim)');
  assert.equal(get('.ct-label', 'letter-spacing'), '.03em');
});

test('D6, D8: the button keeps its width through a run, is not dimmed while running, and shows its focus', () => {
  assert.equal(get('.ct-claim', 'min-width'), '188px');
  assert.equal(get('.ct-claim', 'font-variant-numeric'), 'tabular-nums');
  assert.equal(get(phaseOf('running', ' .ct-claim'), 'opacity'), '1');
  assert.equal(get(phaseOf('running', ' .ct-claim'), 'cursor'), 'progress');
  assert.equal(get('.ct-claim:focus-visible', 'outline'), '2px solid var(--hv-sky)');
  assert.equal(get('.ct-claim:focus-visible', 'outline-offset'), '3px');
});

test('D7: the phone', () => {
  assert.equal(get('.ct', 'margin-top', phone), '8px');
  assert.equal(box(get('.ct', 'padding', phone)), '12px 14px 12px 14px');
  assert.equal(get('.ct-num', 'font-size', phone), '20px');
  assert.equal(get('.ct-label', 'font-size', phone), '11px');
  assert.equal(get('.ct-claim', 'margin-top', phone), '12px');
});

test('L1, L8: the arrival, and the lift under the pointer', () => {
  const arrive = get('.ct', 'animation');
  assert.deepEqual([motion(arrive).ms, motion(arrive).rest[0]], [600, 'var(--hv-ease)']);
  assert.deepEqual(framesOf(arrive).from, { opacity: '0', transform: 'translateY(12px)' });
  assert.equal(get('.ct:hover', 'transform'), 'translateY(-4px)');
  assert.ok(get('.ct', 'transition').includes('var(--hv-spring)'));
  for (const phase of ['quiet', 'running']) {
    assert.equal(get(phaseOf(phase, ' .ct-claim:hover'), 'transform'), 'none', `${phase}: no lift`);
    assert.equal(get(phaseOf(phase, ' .ct-claim:hover::after'), 'background-position'), '130% 0', `${phase}: no sweep`);
  }
});

test('L4: the ring and the coin\'s hop on each pulse, a and b alike', () => {
  assert.equal(get('.ct-ring', 'box-shadow'), '0 0 0 1px rgba(160, 200, 255, .9), 0 0 22px rgba(98, 160, 255, .6)');
  assert.equal(get('.ct-ring', 'opacity'), '0');
  for (const p of ['a', 'b']) {
    const ring = get(`.ct[data-pulse="${p}"] .ct-ring`, 'animation');
    assert.deepEqual([motion(ring).ms, motion(ring).rest[0]], [600, 'var(--hv-ease)']);
    assert.deepEqual(framesOf(ring), { from: { opacity: '.8', transform: 'scale(1)' },
      to: { opacity: '0', transform: 'scale(1.05)' } });
    const hop = get(`.ct[data-pulse="${p}"] .ct-coin`, 'animation');
    assert.deepEqual([motion(hop).ms, motion(hop).rest[0]], [450, 'var(--hv-spring)']);
    assert.deepEqual(Object.values(framesOf(hop)).map((f) => f.transform), ['translateY(-4px) scale(1.15)']);
    const dip = get(`.ct[data-pulse="${p}"] .ct-num`, 'animation');
    assert.deepEqual([motion(dip).ms, motion(dip).rest[0]], [400, 'var(--hv-spring)']);
  }
  assert.notEqual(motion(get('.ct[data-pulse="a"] .ct-ring', 'animation')).name,
    motion(get('.ct[data-pulse="b"] .ct-ring', 'animation')).name, 'a new name plays it again');
});

test('L5: nine coins to their end points, from the button\'s centre, in 900 ms', () => {
  const ends = [[-128, -58, -200], [-84, -96, 160], [-30, -128, -120], [26, -134, 220], [78, -104, -180],
    [118, -62, 140], [136, -14, -240], [-140, -8, 200], [-4, -76, -150]];
  ends.forEach(([x, y, r], i) => {
    const sel = `.ct-burst img:nth-child(${i + 1})`;
    assert.deepEqual([get(sel, '--ct-x'), get(sel, '--ct-y'), get(sel, '--ct-r')], [`${x}px`, `${y}px`, `${r}deg`]);
  });
  assert.equal(get('.ct-burst img', 'width'), '22px');
  assert.equal(get('.ct-burst img', 'opacity'), '0', 'no coin is seen at rest');
  for (const p of ['a', 'b']) {
    const fly = get(`.ct[data-burst="${p}"] .ct-burst img`, 'animation');
    assert.deepEqual([motion(fly).ms, motion(fly).rest[0]], [900, 'var(--hv-ease)']);
    const f = framesOf(fly);
    assert.match(f.from.transform, /scale\(\.3\)$/);
    assert.equal(f.from.opacity, '1');
    assert.equal(f.to.opacity, '0');
    assert.match(f.to.transform, /translate\(var\(--ct-x\), var\(--ct-y\)\) rotate\(var\(--ct-r\)\)/);
  }
});

test('L6: the fill grows to its share while running, and goes at once after', () => {
  assert.equal(get('.ct-fill', 'background'),
    'linear-gradient(180deg, rgba(98, 160, 255, .7), rgba(61, 123, 255, .7))');
  assert.equal(get('.ct-fill', 'transform'), 'scaleX(var(--ct-done, 0))');
  assert.match(get('.ct-fill', 'transform-origin'), /^left/);
  assert.equal(get('.ct-fill', 'opacity'), '0');
  assert.equal(get(phaseOf('running', ' .ct-fill'), 'opacity'), '1');
  assert.equal(get(phaseOf('running', ' .ct-fill'), 'transition'), 'transform 400ms var(--hv-ease)');
  assert.equal(get('.ct-fill', 'transition'), undefined, 'no transition outside a run');
  assert.ok(!sheet.rules.some((r) => [...r.decls.keys()].includes('--ct-done')), 'never sets --ct-done itself');
});

test('L7: the coin breathes on 4 seconds while ready or left, and nothing in quiet', () => {
  for (const phase of ['ready', 'left']) {
    const breathe = get(phaseOf(phase, ' .ct-coin'), 'animation');
    assert.deepEqual([motion(breathe).ms, motion(breathe).rest], [4000, ['ease-in-out', 'infinite']]);
    assert.deepEqual(Object.values(framesOf(breathe)).map((f) => f.transform), ['scale(1.06)']);
  }
  assert.equal(get(phaseOf('quiet', ' .ct-coin'), 'animation'), undefined);
});

test('L10: with reduced motion no lift, no sweep and the fill jumps', () => {
  assert.equal(get('.ct:hover', 'transform', reduced), 'none');
  assert.equal(get('.ct .ct-claim:hover', 'transform', reduced), 'none');
  assert.equal(get('.ct .ct-claim:hover::after', 'background-position', reduced), '130% 0');
  assert.equal(get('.ct-claim::after', 'transition', reduced), 'none');
  assert.equal(get(phaseOf('running', ' .ct-fill'), 'transition', reduced), 'none');
});
