// Made-up rewards of made-up members (SPEC.md B3), each in the form HANS's page hands the tile (SPEC.md section 2).
// The competitions are ones HANS has published; who earned what is invented. No task changes this file.

/** Nothing to claim: one payout already claimed, one waiting for its list to be signed. */
const quiet = {
  payouts: [
    { competition: 'badge-art', amount: '9120', status: 'claimed' },
    { competition: 'fair-split', amount: '15000', status: 'waiting' },
  ],
  pools: [],
};

/** Five rewards in three places: two competitions (one reserved, as "Check reward") and three pay days. */
const five = {
  payouts: [
    { competition: 'passport-card', amount: '25380', status: 'claimable' },
    { competition: 'badge-art', amount: '9120', status: 'pending' },
    { competition: 'profile-facts', amount: '4410', status: 'claimed' },
    { competition: 'tiny-text', amount: '12000', status: 'waiting' },
  ],
  pools: [
    { pool: 'security', day: '2026-12-05', amount: '60000', pending: false },
    { pool: 'bugs', day: '2026-12-05', amount: '1250', pending: false },
    { pool: 'bugs', day: '2026-12-04', amount: '4500', pending: true },
  ],
};

/** One reward. */
const one = {
  payouts: [{ competition: 'rank-board', amount: '3300', status: 'claimable' }],
  pools: [],
};

/** A number as long as the tile must hold: 1,234,567,890. */
const big = {
  payouts: [{ competition: 'exact-amounts', amount: '1234500000', status: 'claimable' }],
  pools: [{ pool: 'bugs', day: '2026-12-06', amount: '67890', pending: false }],
};

/** The states the stand-in page switches between, in its order. `null` is a visitor who is signed out. */
export const states = Object.freeze([
  { key: 'out', label: 'Signed out', member: null },
  { key: 'quiet', label: 'Nothing to claim', member: quiet },
  { key: 'five', label: 'Five rewards', member: five },
  { key: 'one', label: 'One reward', member: one },
  { key: 'big', label: 'A big number', member: big },
]);

/**
 * The stand-in page's claims (B4): the Security bounty's pay day of "Five rewards" fails the first time it is
 * claimed, as a reward the chain has not settled yet would.
 */
export const failsOnce = Object.freeze(['pool:security:2026-12-05']);
