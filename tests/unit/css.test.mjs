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
const KEY = { from: '0%', to: '100%' };
const framesOf = (value) => Object.fromEntries(sheet.frames.get(motion(value).name)
  .flatMap((f) => f.at.split(',').map((at) => [KEY[at.trim()] ?? at.trim(), Object.fromEntries(f.decls)])));
/** The items of an animation value, each as motion() reads it. */
const items = (value) => (value ?? '').split(/,(?![^(]*\))/).map((v) => motion(v.trim()));
const has = (value, parts) => parts.every((part) => (value ?? '').includes(part));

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

test('D3, D4: the tile\'s own width puts the button beside the number or under it, and the coins follow it', () => {
  // 1,234,567,890 in Unbounded 600 at 24px, figures of one width, -.02em: 202px (measured from the kit's font file);
  // with the 22px coin and its 8px gap the number takes 232px. The button is 188px; D3 wants 16px between them.
  const NUMBER = 22 + 8 + 202;
  const track = /^repeat\(auto-fit, minmax\((\d+)px, 1fr\)\)$/.exec(get('.ct', 'grid-template-columns'));
  assert.ok(track, get('.ct', 'grid-template-columns'));
  const column = Number.parseFloat(get('.ct', 'column-gap'));
  assert.equal(column, 16);
  const min = Number(track[1]);
  // the tile's inside, from 320 to 540 wide, less 18px of padding on each side
  for (let inside = 284; inside <= 504; inside += 1) {
    const tracks = Math.max(1, Math.floor((inside + column) / (min + column)));
    assert.ok(tracks <= 2, `${tracks} tracks at ${inside}`);
    if (tracks === 2) assert.ok(inside - 188 - NUMBER >= 16, `beside it at ${inside}: the number meets the button`);
    else assert.ok(inside - 188 - NUMBER < 16, `under it at ${inside}, though there is room beside it`);
  }
  // no window width moves it: the only width the file asks about is the phone's
  const queries = sheet.rules.flatMap((r) => r.within).filter((w) => /width/.test(w));
  assert.deepEqual([...new Set(queries)], [`@media${PHONE}`]);
  assert.deepEqual([get('.ct-claim', 'grid-column'), get('.ct-claim', 'grid-row'), get('.ct-claim', 'justify-self')],
    ['-2 / -1', 'span 2', 'end']);
  assert.equal(get('.ct', 'grid-auto-flow'), 'row dense');
  // beside the number it spans the two rows; under it the next two, 12px of air and its own 48 (the phone sizes its
  // own rows and keeps its 12px margin)
  assert.deepEqual([get('.ct', 'grid-template-rows'), get('.ct', 'grid-auto-rows'), get('.ct-claim', 'align-self')],
    ['auto auto', '12px 48px', 'end']);
  assert.equal(get('.ct', 'grid-auto-rows', phone), 'auto');
  assert.equal(get('.ct-label', 'margin-top'), '4px');
  // the coins start at the button's centre: 18px of padding and half of 188 from the right, 16 and half of 48 up
  assert.equal(get('.ct-burst', 'position'), 'absolute');
  assert.deepEqual([get('.ct-burst', 'right'), get('.ct-burst', 'bottom')], [`${18 + 188 / 2}px`, `${16 + 48 / 2}px`]);
  assert.deepEqual([get('.ct-burst', 'right', phone), get('.ct-burst', 'bottom', phone)], ['50%', `${12 + 48 / 2}px`]);
  assert.equal(get('.ct-claim', 'min-height'), '48px');
});

test('L1, L8: the arrival, and the lift under the pointer', () => {
  const arrive = get('.ct', 'animation');
  assert.equal(motion(arrive).ms, 600);
  assert.ok(has(arrive, ['var(--hv-ease)']));
  assert.deepEqual(framesOf(arrive)['0%'], { opacity: '0', transform: 'translateY(12px)' });
  assert.equal(get('.ct:hover', 'transform'), 'translateY(-4px)');
  assert.ok(get('.ct', 'transition').includes('var(--hv-spring)'));
  for (const phase of ['quiet', 'running']) {
    assert.equal(get(phaseOf(phase, ' .ct-claim:hover'), 'transform'), 'none', `${phase}: no lift`);
  }
});

test('L4: the ring and the coin\'s hop on each pulse, a and b alike', () => {
  assert.equal(get('.ct-ring', 'box-shadow'), '0 0 0 1px rgba(160, 200, 255, .9), 0 0 22px rgba(98, 160, 255, .6)');
  assert.equal(get('.ct-ring', 'opacity'), '0');
  for (const p of ['a', 'b']) {
    const ring = get(`.ct[data-pulse="${p}"] .ct-ring`, 'animation');
    assert.equal(motion(ring).ms, 600);
    assert.ok(has(ring, ['var(--hv-ease)']));
    assert.deepEqual(framesOf(ring), { '0%': { opacity: '.8', transform: 'scale(1)' },
      '100%': { opacity: '0', transform: 'scale(1.05)' } });
    const hop = get(`.ct[data-pulse="${p}"] .ct-coin`, 'animation');
    assert.equal(motion(hop).ms, 450);
    assert.ok(has(hop, ['var(--hv-spring)']));
    assert.deepEqual(Object.values(framesOf(hop)).map((f) => f.transform), ['translateY(-4px) scale(1.15)']);
    const dip = get(`.ct[data-pulse="${p}"] .ct-num`, 'animation');
    assert.equal(motion(dip).ms, 400);
    assert.ok(has(dip, ['var(--hv-spring)']));
    assert.ok(Object.values(framesOf(dip)).some((f) => (f.transform ?? '').includes('translateY(3px)')));
  }
  assert.notEqual(motion(get('.ct[data-pulse="a"] .ct-ring', 'animation')).name,
    motion(get('.ct[data-pulse="b"] .ct-ring', 'animation')).name, 'a new name plays it again');
});

test('L5: nine coins to their end points, from the button\'s centre, in 900 ms', () => {
  const ends = [[-128, -58, -200], [-84, -96, 160], [-30, -128, -120], [26, -134, 220], [78, -104, -180],
    [118, -62, 140], [136, -14, -240], [-140, -8, 200], [-4, -76, -150]];
  ends.forEach(([x, y, r], i) => {
    const sel = `.ct-burst img:nth-child(${i + 1})`;
    const own = sheet.rules.filter((rule) => rule.selectors.includes(sel)).flatMap((rule) => [...rule.decls.values()]);
    for (const n of [`${x}px`, `${y}px`, `${r}deg`]) assert.ok(own.some((v) => v.includes(n)), `${sel}: ${n}`);
  });
  assert.equal(get('.ct-burst img', 'width'), '22px');
  assert.equal(get('.ct-burst img', 'opacity'), '0', 'no coin is seen at rest');
  for (const p of ['a', 'b']) {
    const fly = get(`.ct[data-burst="${p}"] .ct-burst img`, 'animation');
    assert.equal(motion(fly).ms, 900);
    assert.ok(has(fly, ['var(--hv-ease)']));
    const f = framesOf(fly);
    assert.ok(f['0%'].transform.includes('scale(.3)'));
    assert.equal(f['0%'].opacity, '1');
    assert.equal(f['100%'].opacity, '0');
  }
});

test('L6: the fill grows to its share while running, and goes at once after', () => {
  assert.equal(get('.ct-fill', 'background'),
    'linear-gradient(180deg, rgba(98, 160, 255, .7), rgba(61, 123, 255, .7))');
  assert.equal(get('.ct-fill', 'transform'), 'scaleX(var(--ct-done, 0))');
  assert.match(get('.ct-fill', 'transform-origin'), /^left/);
  assert.equal(get(phaseOf('running', ' .ct-fill'), 'transition'), 'transform 400ms var(--hv-ease)');
  assert.ok([undefined, 'none'].includes(get('.ct-fill', 'transition')), 'no transition outside a run');
  assert.ok(!sheet.rules.some((r) => [...r.decls.keys()].includes('--ct-done')), 'never sets --ct-done itself');
});

test('L7: the coin breathes on 4 seconds while ready or left, and nothing in quiet', () => {
  for (const phase of ['ready', 'left']) {
    const breathe = get(phaseOf(phase, ' .ct-coin'), 'animation');
    assert.equal(motion(breathe).ms, 4000);
    assert.ok(has(breathe, ['ease-in-out', 'infinite']));
    assert.deepEqual(Object.values(framesOf(breathe)).map((f) => f.transform), ['scale(1.06)']);
  }
  assert.ok([undefined, 'none'].includes(get(phaseOf('quiet', ' .ct-coin'), 'animation')));
});

test('L10: with reduced motion no lift, no sweep and the fill jumps', () => {
  assert.equal(get('.ct:hover', 'transform', reduced), 'none');
  assert.equal(get('.ct .ct-claim:hover', 'transform', reduced), 'none');
  assert.equal(get('.ct-claim::after', 'transition', reduced), 'none');
  assert.equal(get(phaseOf('running', ' .ct-fill'), 'transition', reduced), 'none');
});

test('L4, L7: a claim landing as the run ends still hops while the coin breathes', () => {
  for (const phase of ['ready', 'left']) {
    for (const p of ['a', 'b']) {
      const list = items(get(`.ct[data-phase="${phase}"][data-pulse="${p}"] .ct-coin`, 'animation'));
      assert.equal(list.at(-1).ms, 450, `${phase} ${p}: the hop is listed last, so it wins over the breath`);
      assert.ok(list.some((m) => m.ms === 4000));
    }
  }
});
