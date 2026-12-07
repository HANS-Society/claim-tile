// CT-2 builds this (tasks/CT-2.md). Keep the four exports as they are.

const COMPETITION = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const AMOUNT = /^(?:0|[1-9][0-9]{0,29})$/;
const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const PHASES = ['quiet', 'ready', 'running', 'left'];
const TYPES = ['owed', 'press', 'landed', 'failed'];
const FIELDS = ['kind', 'ref', 'title', 'amount'];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function needType(valid, what) {
  if (!valid) throw new TypeError('Invalid type for ' + what);
}

function needValue(valid, what) {
  if (!valid) throw new RangeError('Invalid value for ' + what);
}

/** M5: YYYY-MM-DD, a real day of the calendar from 2000-01-01 to 2099-12-31. */
function isDay(text) {
  if (!DAY.test(text)) return false;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8, 10));
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/** R1: an item as owed gives it. */
function isItem({ kind, ref, title, amount }) {
  let refOk = false;
  if (kind === 'payout') refOk = ref.startsWith('factory:') && COMPETITION.test(ref.slice(8));
  else if (kind === 'pool') {
    const [head, pool, day, ...rest] = ref.split(':');
    refOk = head === 'pool' && (pool === 'bugs' || pool === 'security') && day !== undefined && rest.length === 0
      && isDay(day);
  }
  const size = [...title].length;
  return refOk && size >= 1 && size <= 80 && AMOUNT.test(amount) && amount !== '0';
}

const isEntry = (entry) => isRecord(entry) && FIELDS.every((key) => typeof entry[key] === 'string');
const allDifferent = (list) => new Set(list).size === list.length;
const refsOf = (items) => items.map((item) => item.ref);
const copyItem = ({ kind, ref, title, amount }) => ({ kind, ref, title, amount });

/** R5: the phase when nothing is running. */
function restPhase(owed, failed) {
  if (owed.some((item) => failed.includes(item.ref))) return 'left';
  return owed.length > 0 ? 'ready' : 'quiet';
}

/** R3: the state, its types, then its values. */
function checkState(state) {
  needType(isRecord(state), 'state');
  const { phase, owed, run, next, landed, failed } = state;
  needType(typeof phase === 'string', 'phase');
  needType(Array.isArray(owed) && Array.isArray(run), 'owed and run');
  needType(owed.every(isEntry) && run.every(isEntry), 'items');
  needType(isNumber(next), 'next');
  needType(Array.isArray(landed) && Array.isArray(failed), 'landed and failed');
  needType(landed.every((ref) => typeof ref === 'string') && failed.every((ref) => typeof ref === 'string'), 'refs');

  needValue(PHASES.includes(phase), 'phase');
  needValue(owed.every(isItem) && run.every(isItem), 'items');
  needValue(owed.length <= 200 && run.length <= 200, 'item count');
  needValue(allDifferent(refsOf(owed)) && allDifferent(refsOf(run)), 'refs twice');
  needValue(Number.isInteger(next) && next >= 0 && next <= run.length, 'next');
  needValue((phase === 'running') === (next < run.length), 'running');
  needValue(allDifferent(landed) && allDifferent(failed), 'refs twice');
  needValue(failed.every((ref) => run.some((item) => item.ref === ref)), 'failed');
  needValue(owed.every((item) => !landed.includes(item.ref)), 'landed');
  needValue(phase === 'running' || phase === restPhase(owed, failed), 'phase');
}

/** R4: the event, its types, then its values. */
function checkEvent(event) {
  needType(isRecord(event) && typeof event.type === 'string', 'event');
  const { type } = event;
  if (type === 'owed') needType(Array.isArray(event.items) && event.items.every(isEntry), 'items');
  if (type === 'landed' || type === 'failed') needType(typeof event.ref === 'string', 'ref');
  needValue(TYPES.includes(type), 'event type');
  if (type === 'owed') {
    needValue(event.items.every(isItem) && event.items.length <= 200 && allDifferent(refsOf(event.items)), 'items');
  }
}

/** The exact sum of the items' amounts, as a sum (M6). */
function sumOf(items) {
  return items.reduce((sum, item) => sum + BigInt(item.amount), 0n).toString();
}

/** The state before anything happened (SPEC.md R2). */
export function startRun() {
  return { phase: 'quiet', owed: [], run: [], next: 0, landed: [], failed: [] };
}

/** The next state and what the tile must do (SPEC.md R3 to R9): { state, claim, pulse, burst, ended }. */
export function nextRun(state, event) {
  checkState(state);
  checkEvent(event);
  const s = {
    phase: state.phase, owed: state.owed.map(copyItem), run: state.run.map(copyItem), next: state.next,
    landed: [...state.landed], failed: [...state.failed],
  };
  const answer = { state: s, claim: null, pulse: false, burst: false, ended: null };
  const running = s.phase === 'running';
  if (event.type === 'owed') {
    s.owed = event.items.filter((item) => !s.landed.includes(item.ref)).map(copyItem);
    if (!running) s.phase = restPhase(s.owed, s.failed);
    return answer;
  }
  if (event.type === 'press') {
    if (running || s.owed.length === 0) return answer;
    s.run = s.owed.map(copyItem);
    s.next = 0;
    s.failed = [];
    s.phase = 'running';
    answer.claim = copyItem(s.run[0]);
    return answer;
  }
  if (!running || event.ref !== s.run[s.next].ref) return answer;
  if (event.type === 'landed') {
    s.landed.push(event.ref);
    s.owed = s.owed.filter((item) => item.ref !== event.ref);
    answer.pulse = true;
  } else s.failed.push(event.ref);
  s.next += 1;
  if (s.next < s.run.length) {
    answer.claim = copyItem(s.run[s.next]);
    return answer;
  }
  s.phase = restPhase(s.owed, s.failed);
  const claimed = s.run.filter((item) => !s.failed.includes(item.ref));
  answer.ended = { landed: s.run.length - s.failed.length, left: s.failed.length, amount: sumOf(claimed) };
  answer.burst = s.failed.length === 0;
  return answer;
}

/** What the tile shows for a state (SPEC.md R10): { phase, amount, step, of }. */
export function runView(state) {
  checkState(state);
  const running = state.phase === 'running';
  return {
    phase: state.phase,
    amount: sumOf(state.owed),
    step: running ? state.next + 1 : 0,
    of: running ? state.run.length : 0,
  };
}

/** A copy of a state, sharing nothing with it. */
function copyState(state) {
  return {
    phase: state.phase, owed: state.owed.map(copyItem), run: state.run.map(copyItem), next: state.next,
    landed: [...state.landed], failed: [...state.failed],
  };
}

/** The thin runner around the machine (SPEC.md R11 to R14): { owed(items), press(), stop(), state() }. */
export function makeRunner(options) {
  needType(isRecord(options), 'options');
  needType(typeof options.claim === 'function', 'claim');
  needType(typeof options.change === 'function', 'change');
  const { claim, change } = options;
  let state = startRun();
  let stopped = false;

  /** R12, R13: one event fed, its answer kept and told, then its claim sent. */
  function feed(event) {
    const answer = nextRun(state, event);
    state = copyState(answer.state);
    change(answer);
    if (answer.claim !== null && !stopped) send(answer.claim);
  }

  function send(item) {
    const { ref } = item;
    let pending;
    try {
      pending = Promise.resolve(claim(item));
    } catch (error) {
      pending = Promise.reject(error);
    }
    pending.then((value) => value === true, () => false).then((paid) => {
      if (!stopped) feed({ type: paid ? 'landed' : 'failed', ref });
    });
  }

  return {
    owed(items) {
      if (!stopped) feed({ type: 'owed', items });
    },
    press() {
      if (!stopped) feed({ type: 'press' });
    },
    stop() {
      stopped = true;
    },
    state() {
      return copyState(state);
    },
  };
}
