// CT-1 builds this (tasks/CT-1.md). Keep the four exports as they are.

const COMPETITION = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const AMOUNT = /^(?:0|[1-9][0-9]{0,29})$/;
const SUM = /^(?:0|[1-9][0-9]{0,39})$/;
const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const STATUSES = ['claimable', 'pending', 'claimed', 'waiting'];
const POOLS = { bugs: 'Bug bounty', security: 'Security bounty' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PHASES = ['quiet', 'ready', 'running', 'left'];
const WORDS = { quiet: 'Claim all', ready: 'Claim all', left: 'Try again' };
const STATE = {
  quiet: ' aria-disabled="true"', ready: '', running: ' aria-disabled="true" aria-busy="true"', left: '',
};
const COINS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<img src="art/${n % 3 === 0 ? 'hans' : 'ubai'}.svg" alt="">`)
  .join('');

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
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= days;
}

/** No entry gives the same key twice. */
function allDifferent(list, keyOf) {
  return new Set(list.map(keyOf)).size === list.length;
}

/** Section 2: the member, every type, then every value. */
function checkMember(member) {
  needType(isRecord(member), 'member');
  const { payouts, pools } = member;
  needType(Array.isArray(payouts), 'payouts');
  needType(payouts.every(isRecord), 'payout');
  needType(payouts.every((p) => ['competition', 'amount', 'status'].every((key) => typeof p[key] === 'string')),
    'payout fields');
  needType(Array.isArray(pools), 'pools');
  needType(pools.every(isRecord), 'pay day');
  needType(pools.every((p) => ['pool', 'day', 'amount'].every((key) => typeof p[key] === 'string')
    && typeof p.pending === 'boolean'), 'pay day fields');

  needValue(payouts.length <= 100, 'payout count');
  needValue(payouts.every((p) => COMPETITION.test(p.competition)), 'competition');
  needValue(payouts.every((p) => AMOUNT.test(p.amount)), 'payout amount');
  needValue(payouts.every((p) => STATUSES.includes(p.status)), 'status');
  needValue(allDifferent(payouts, (p) => p.competition), 'competition twice');
  needValue(pools.length <= 100, 'pay day count');
  needValue(pools.every((p) => Object.hasOwn(POOLS, p.pool)), 'pool');
  needValue(pools.every((p) => isDay(p.day)), 'day');
  needValue(pools.every((p) => AMOUNT.test(p.amount)), 'pay day amount');
  needValue(allDifferent(pools, (p) => `${p.pool} ${p.day}`), 'pay day twice');
}

/** O3: a competition's title. */
function competitionTitle(competition) {
  const words = competition.split('-').join(' ');
  return words[0].toUpperCase() + words.slice(1);
}

/** O3: a pay day's title. */
function dayTitle(pool, day) {
  const month = MONTHS[Number(day.slice(5, 7)) - 1];
  return `${POOLS[pool]}, ${Number(day.slice(8, 10))} ${month} ${day.slice(0, 4)}`;
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** What can be claimed now, and its exact total (SPEC.md O1 to O7): { items, total }. */
export function owed(member) {
  checkMember(member);
  const payouts = member.payouts
    .filter((p) => (p.status === 'claimable' || p.status === 'pending') && p.amount !== '0')
    .sort((a, b) => byText(a.competition, b.competition))
    .map((p) => ({ kind: 'payout', ref: `factory:${p.competition}`, title: competitionTitle(p.competition),
      amount: p.amount }));
  const days = member.pools
    .filter((p) => p.amount !== '0')
    .sort((a, b) => byText(a.day, b.day) || byText(a.pool, b.pool))
    .map((p) => ({ kind: 'pool', ref: `pool:${p.pool}:${p.day}`, title: dayTitle(p.pool, p.day), amount: p.amount }));
  const items = payouts.concat(days);
  const total = items.reduce((sum, item) => sum + BigInt(item.amount), 0n);
  return { items, total: total.toString() };
}

/** Whole UBAI as the tile writes it (SPEC.md O8): amountText('1234567') is '1,234,567'. */
export function amountText(amount) {
  needType(typeof amount === 'string', 'amount');
  needValue(SUM.test(amount), 'amount');
  let out = '';
  for (let i = 0; i < amount.length; i += 1) {
    if (i > 0 && (amount.length - i) % 3 === 0) out += ',';
    out += amount[i];
  }
  return out;
}

/** The number on its way from one amount to another, exactly (SPEC.md O9). */
export function between(from, to, part) {
  needType(typeof from === 'string', 'from');
  needType(typeof to === 'string', 'to');
  needType(isNumber(part), 'part');
  needValue(SUM.test(from), 'from');
  needValue(SUM.test(to), 'to');
  needValue(Number.isInteger(part) && part >= 0 && part <= 10000, 'part');
  const start = BigInt(from);
  return (start + ((BigInt(to) - start) * BigInt(part)) / 10000n).toString();
}

/** The tile as one string of markup (SPEC.md O10 to O14). */
export function tileMarkup(view) {
  needType(isRecord(view), 'view');
  const { phase, amount, step, of } = view;
  needType(typeof phase === 'string' && typeof amount === 'string', 'phase and amount');
  needType(isNumber(step) && isNumber(of), 'step and of');
  needValue(PHASES.includes(phase), 'phase');
  needValue(SUM.test(amount), 'amount');
  needValue(Number.isInteger(step) && Number.isInteger(of), 'step and of');
  needValue(phase === 'running' ? step >= 1 && step <= of && of >= 1 && of <= 200 : step === 0 && of === 0,
    'step and of');
  const words = phase === 'running' ? `Claiming ${step} of ${of}` : WORDS[phase];
  return `<div class="ct hv-glass" data-phase="${phase}"><span class="ct-ring" aria-hidden="true"></span>`
    + `<span class="ct-amount"><img class="ct-coin" src="art/ubai.svg" alt=""><b class="ct-num">${amountText(amount)}`
    + '</b></span><span class="ct-label">Your claimable UBAI</span>'
    + `<button class="ct-claim hv-btn hv-btn-primary" type="button"${STATE[phase]}>`
    + `<span class="ct-fill" aria-hidden="true"></span><span class="ct-words">${words}</span></button>`
    + `<span class="ct-burst" aria-hidden="true">${COINS}</span></div>`;
}
