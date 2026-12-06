// The stand-in page (SPEC.md N2): a small window and elements with exactly the DOM that mount.js may use, and a
// stage the tests drive (presses, frames, the clock). HANS supplies it; no task changes it.
// Its objects take no other property: writing one that N2 does not list throws a TypeError.

const VOID = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'source']);
const REDUCED = '(prefers-reduced-motion: reduce)';
export const FRAME_MS = 16;
const inner = new WeakMap(); // element -> { stage, name, attrs: [[name, value]], kids, parent }
const heard = new WeakMap(); // element -> [{ type, listener, capture }]

function fail(what) {
  throw new TypeError(`the stand-in page has no ${what} (SPEC.md N2 lists what mount.js may use)`);
}

/** One compound selector: a tag name, .class, [name] and [name="value"] parts, nothing else. */
function parseSelector(selector) {
  const parts = [];
  const re = /([a-z][a-z0-9-]*)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/gy;
  let at = 0;
  while (at < String(selector).length) {
    re.lastIndex = at;
    const m = re.exec(selector);
    if (!m) fail(`selector like ${JSON.stringify(selector)}`);
    at = re.lastIndex;
    if (m[1]) parts.push((e) => inner.get(e).name === m[1]);
    else if (m[2]) parts.push((e) => (e.getAttribute('class') ?? '').split(/\s+/).includes(m[2]));
    else parts.push((e) => (m[4] === undefined ? e.hasAttribute(m[3]) : e.getAttribute(m[3]) === m[4]));
  }
  if (!parts.length) fail('empty selector');
  return (e) => parts.every((p) => p(e));
}

const capturing = (options) => options === true || Boolean(options?.capture);

function makeStyle(stage, element) {
  const props = new Map();
  const style = {
    setProperty(name, value) {
      props.set(String(name), String(value));
      stage.styles.push({ element, name: String(name), value: String(value) });
    },
    getPropertyValue(name) { return props.get(String(name)) ?? ''; },
    removeProperty(name) {
      const old = props.get(String(name)) ?? '';
      props.delete(String(name));
      return old;
    },
  };
  return new Proxy(style, {
    get: (t, key) => (typeof key === 'symbol' || Object.hasOwn(t, key) ? t[key] : fail(`style.${key}`)),
    set: (t, key) => fail(`style.${String(key)} to write (style.setProperty writes)`),
  });
}

class FakeElement {
  constructor(stage, name) {
    inner.set(this, { stage, name: String(name).toLowerCase(), attrs: [], kids: [], parent: null });
    heard.set(this, []);
    stage.targets.push(this);
    Object.defineProperty(this, 'style', { value: makeStyle(stage, this) });
    Object.preventExtensions(this);
  }

  get tagName() { return inner.get(this).name.toUpperCase(); }
  get parentElement() { return inner.get(this).parent; }
  get children() { return inner.get(this).kids.filter((k) => k instanceof FakeElement); }
  get hidden() { return this.hasAttribute('hidden'); }
  set hidden(on) { if (on) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); }

  #find(name) { return inner.get(this).attrs.find(([k]) => k.toLowerCase() === String(name).toLowerCase()); }
  getAttribute(name) { return this.#find(name)?.[1] ?? null; }
  hasAttribute(name) { return Boolean(this.#find(name)); }
  setAttribute(name, value) {
    const found = this.#find(name);
    if (found) found[1] = String(value);
    else inner.get(this).attrs.push([String(name), String(value)]);
  }
  removeAttribute(name) {
    const me = inner.get(this);
    me.attrs = me.attrs.filter(([k]) => k.toLowerCase() !== String(name).toLowerCase());
  }

  addEventListener(type, listener, options) {
    const list = heard.get(this);
    const capture = capturing(options);
    if (!list.some((l) => l.type === type && l.listener === listener && l.capture === capture)) {
      list.push({ type, listener, capture });
    }
  }
  removeEventListener(type, listener, options) {
    const capture = capturing(options);
    const same = (l) => l.type === type && l.listener === listener && l.capture === capture;
    heard.set(this, heard.get(this).filter((l) => !same(l)));
  }

  contains(node) {
    for (let e = node; e instanceof FakeElement; e = e.parentElement) if (e === this) return true;
    return false;
  }
  closest(selector) {
    const match = parseSelector(selector);
    for (let e = this; e; e = e.parentElement) if (match(e)) return e;
    return null;
  }
  querySelector(selector) {
    const match = parseSelector(selector);
    const walk = (e) => {
      for (const k of e.children) {
        if (match(k)) return k;
        const found = walk(k);
        if (found) return found;
      }
      return null;
    };
    return walk(this);
  }

  get innerHTML() { return inner.get(this).kids.map(serialize).join(''); }
  set innerHTML(markup) {
    const me = inner.get(this);
    for (const k of me.kids) if (k instanceof FakeElement) inner.get(k).parent = null;
    me.kids = parse(me.stage, String(markup), this);
    me.stage.writes.push(String(markup));
  }
  get textContent() {
    const text = (n) => (n instanceof FakeElement ? inner.get(n).kids.map(text).join('') : n.text);
    return text(this);
  }
  set textContent(words) {
    const me = inner.get(this);
    for (const k of me.kids) if (k instanceof FakeElement) inner.get(k).parent = null;
    me.kids = String(words) === '' ? [] : [{ text: String(words) }];
    me.stage.texts.push({ element: this, text: String(words), at: me.stage.now });
  }
}

function serialize(node) {
  if (!(node instanceof FakeElement)) return node.text;
  const me = inner.get(node);
  const attrs = me.attrs.map(([k, v]) => ` ${k}="${v}"`).join('');
  if (VOID.has(me.name)) return `<${me.name}${attrs}>`;
  return `<${me.name}${attrs}>${me.kids.map(serialize).join('')}</${me.name}>`;
}

/** Markup as CT-1 writes it: tags with name="value" attributes, text and void elements. */
function parse(stage, markup, into) {
  const top = [];
  const open = [{ element: into, kids: top }];
  const re = /<\/([a-z][\w-]*)>|<([a-z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*>|([^<]+)/giy;
  let at = 0;
  while (at < markup.length) {
    re.lastIndex = at;
    const m = re.exec(markup);
    if (!m) fail(`markup it can read at ${JSON.stringify(markup.slice(at, at + 30))}`);
    at = re.lastIndex;
    const here = open[open.length - 1];
    if (m[4] !== undefined) here.kids.push({ text: m[4] });
    else if (m[1]) {
      const stray = open.length < 2 || inner.get(here.element).name !== m[1].toLowerCase();
      if (stray) fail(`markup with a stray </${m[1]}>`);
      open.pop();
    } else {
      const e = new FakeElement(stage, m[2]);
      for (const a of m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) e.setAttribute(a[1], a[2] ?? '');
      inner.get(e).parent = here.element;
      here.kids.push(e);
      if (!VOID.has(m[2].toLowerCase())) open.push({ element: e, kids: inner.get(e).kids });
    }
  }
  if (open.length > 1) fail('markup with an element left open');
  return top;
}

/**
 * A fresh page: { window, stage }. `stage.root` is the tile's place, `<div id="claim" hidden>`, in a body. Frames
 * come every FRAME_MS milliseconds of the stage's clock, which moves only when a test moves it.
 */
export function makeStage({ reduced = false } = {}) {
  const stage = {
    now: 0, frames: new Map(), nextFrame: 1, targets: [], writes: [], texts: [], styles: [], reduced,
  };
  const performance = Object.freeze({ now: () => stage.now });
  const window = new (class FakeWindow {
    get performance() { return performance; }
    matchMedia(query) { return Object.freeze({ media: String(query), matches: stage.reduced && query === REDUCED }); }
    requestAnimationFrame(callback) {
      const id = stage.nextFrame;
      stage.nextFrame += 1;
      stage.frames.set(id, callback);
      return id;
    }
    cancelAnimationFrame(id) { stage.frames.delete(id); }
  })();
  Object.preventExtensions(window);
  const body = new FakeElement(stage, 'body');
  const root = new FakeElement(stage, 'div');
  root.setAttribute('id', 'claim');
  root.hidden = true;
  inner.get(root).parent = body;
  inner.get(body).kids.push(root);

  const dispatch = (target, type, init = {}) => {
    let stopped = false;
    const event = { type, target, ...init, stopPropagation() { stopped = true; } };
    const path = [];
    for (let e = target; e; e = e.parentElement) path.push(e);
    for (let i = path.length - 1; i >= 0 && !stopped; i -= 1) {
      for (const l of [...heard.get(path[i])]) if (l.type === type && l.capture) l.listener.call(path[i], event);
    }
    for (let i = 0; i < path.length && !stopped; i += 1) {
      for (const l of [...heard.get(path[i])]) if (l.type === type && !l.capture) l.listener.call(path[i], event);
    }
    return event;
  };

  Object.assign(stage, {
    window, body, root,
    /** The element under `root` that matches the selector, or null. */
    find(selector) { return root.querySelector(selector); },
    /** A press on the element, as a browser reports a click, a tap, or Enter or Space on a button. */
    click(target) { return dispatch(target, 'click'); },
    /** Any other event on the element (focusin, keydown, pointerdown...): mount.js must not take it as a press. */
    fire(target, type, init) { return dispatch(target, type, init); },
    /** Runs the frames that wait, at the clock's time; frames they ask for wait for the next one. */
    frame() {
      const due = [...stage.frames.entries()];
      stage.frames.clear();
      for (const [, callback] of due) callback(stage.now);
    },
    /** Moves the clock on by `ms`, one frame every FRAME_MS. */
    advance(ms) {
      const end = stage.now + ms;
      while (stage.now + FRAME_MS <= end) {
        stage.now += FRAME_MS;
        stage.frame();
      }
      stage.now = end;
    },
    frameCount() { return stage.frames.size; },
    listenerCount() { return stage.targets.reduce((n, t) => n + heard.get(t).length, 0); },
  });
  return { window, stage };
}

/** Lets every promise that has settled run its callbacks (the runner's claims answer in later microtasks). */
export async function settle() {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => { setImmediate(resolve); });
}

/** A claim the test answers by hand: claim(item) returns a promise; answer(true | false | Error) settles the oldest. */
export function handClaims() {
  const asked = [];
  const waiting = [];
  const claim = (item) => new Promise((resolve, reject) => {
    asked.push(item);
    waiting.push({ resolve, reject, item });
  });
  const answer = (value) => {
    const next = waiting.shift();
    if (!next) throw new Error('no claim is waiting');
    if (value instanceof Error) next.reject(value);
    else next.resolve(value);
    return next.item;
  };
  return { claim, asked, answer, waiting: () => waiting.length };
}
