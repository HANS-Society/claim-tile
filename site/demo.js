// The fixture page (SPEC.md B4): the top of the Factory page with the tile under its metrics, a made-up member to
// sign in as, and a stand-in for HANS's own claims. No task changes this file.
import { failsOnce, states } from './data/members.js';
import { mountClaimTile } from './claim/mount.js';

const status = document.getElementById('status');
const failed = new Set();
let current = null;
let chosen = 'five';

/** Whole UBAI as Earn writes numbers: 1,234 (the stand-in's own, for the status line). */
const fmt = (amount) => BigInt(amount).toLocaleString('en-US');

/** What the server would now say: a claimed payout is claimed, a claimed pay day is gone from the list. */
function settle(ref) {
  const [kind, a, b] = ref.split(':');
  if (kind === 'factory') {
    for (const p of current.payouts) if (p.competition === a) p.status = 'claimed';
  } else {
    current.pools = current.pools.filter((d) => !(d.pool === a && d.day === b));
  }
}

/** HANS's claim, stood in for: an answer after 700 ms. `true` is paid; anything else is not. */
function claim(item) {
  const asked = current;
  return new Promise((resolve) => {
    setTimeout(() => {
      if (asked !== current) return resolve(false);
      if (failsOnce.includes(item.ref) && !failed.has(item.ref)) {
        failed.add(item.ref);
        return resolve(false);
      }
      settle(item.ref);
      return resolve(true);
    }, 700);
  });
}

function ended({ landed, left, amount }) {
  const paid = landed ? `Claimed ${fmt(amount)} UBAI.` : '';
  status.textContent = [paid, left ? `${left} left.` : ''].filter(Boolean).join(' ');
}

let tile = null;
try {
  tile = mountClaimTile({ root: document.getElementById('claim'), claim, ended });
} catch (error) {
  if (!String(error && error.message).startsWith('not built yet')) throw error;
  const link = document.createElement('a');
  link.href = 'claim/sample.html';
  link.textContent = 'claim/sample.html';
  status.append('The tile is not built yet. Until it is, ', link, ' shows it by hand.');
}

/** Sign in as another made-up member: the page signs the last one out first, as it does for another account. */
function choose(key) {
  chosen = key;
  const state = states.find((s) => s.key === key);
  current = state.member === null ? null : structuredClone(state.member);
  failed.clear();
  for (const b of document.querySelectorAll('#states button')) {
    b.setAttribute('aria-pressed', String(b.dataset.key === key));
  }
  if (!tile) return;
  status.textContent = '';
  tile.update(null);
  if (current) tile.update(current);
}

for (const s of states) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.key = s.key;
  b.textContent = s.label;
  b.addEventListener('click', () => choose(s.key));
  document.getElementById('states').append(b);
}
choose(chosen);

// The page draws again on every answer from HANS (every 15 seconds on the site; every 2 here) and hands the tile
// what the server says now.
setInterval(() => { if (tile && current) tile.update(current); }, 2000);
