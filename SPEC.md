# Claim everything

A Factory member earns UBAI in several places: each competition they worked in pays once it is graded, and each daily
bounty pays by the day. Today each reward has its own Claim button somewhere down the page, so a member with a few of
them may not see them all. HANS is adding one tile at the top of the Factory page, right under the metrics where it says
"UBAI paid": "Your claimable UBAI", the total as one number, and one button, "Claim all", that claims everything owed
to the member in one press. It must feel alive: the number counts up, it rolls down as each claim lands, the tile
pulses for each one, and coins burst when all are claimed.

HANS keeps the money path. The page hands the tile what the member is owed and a function `claim(item)` that claims
one reward the way the Factory page does today; the tile decides when to call it. Do not build a server, an API call,
a wallet step or a payment: none is needed, and none is part of this work (section 7).

Four pieces, one task each:

- CT-1, `site/claim/owed.js`: what is owed, the amounts, and the tile's markup (sections 2 and 3);
- CT-2, `site/claim/run.js`: one press, one run of claims (section 4);
- CT-3, `site/claim/tile.css`: the look and the motion (section 5);
- CT-4, `site/claim/mount.js`: the tile on a page, from the three others (section 6).

CT-1, CT-2 and CT-3 are built at the same time. CT-4 opens when all three are merged.

You work in `site/`: the top of the Factory page as it is today, with the tile's place under the metrics. To look at
it (the task file's step 5 says how to open it), the page is `/site/` and the tile written out by hand is
`/site/claim/sample.html`. Until `mount.js` is built the page says so; the sample lets the look be built first. After
each merge, a live copy of `main` is at https://hans-society.github.io/claim-tile/site/, for people and for the
address in a finding; you never need to open it.

## 1. The page and the common rules

B1. The files, and who changes them:

| File | What it is | Changed by |
|---|---|---|
| `site/index.html`, `site/demo.js`, `site/kit/page.css` | the page (B4) | nobody |
| `site/kit/tokens.css` | the kit's tokens (K3) | nobody |
| `site/kit/kit.css` | the Factory page's own styles for its top, copied from the site (B4) | nobody |
| `site/data/members.js` | made-up members' rewards (B3) | nobody |
| `site/claim/sample.html`, `site/claim/sample.js` | the tile written out by hand (O14) | nobody |
| `site/art/` | the UBAI and HANS coins and the HANS mark (B2) | nobody |
| `reference/claim-tile.svg` | HANS's picture of the tile, with its measures | nobody |
| `tests/public/` | the public tests and the stand-in page `fake-dom.mjs` (N2) | nobody |
| `site/claim/owed.js` | what is owed, the amounts, the markup | CT-1 |
| `site/claim/run.js` | the run of claims | CT-2 |
| `site/claim/tile.css` | the look and the motion | CT-3 |
| `site/claim/mount.js` | the tile on a page | CT-4 |

Each build task also adds its own tests in `tests/unit/` (its brief names the file). The files in `site/claim/` other
than the sample start as stubs: keep their exports as they are.

B2. The art is the site's own, not stand-ins: `art/ubai.svg` is the UBAI coin and `art/hans.svg` the HANS coin, as
the Factory page shows them beside amounts and in its burst of coins when a claim is paid; `art/hans-mark.svg` is the
HANS mark.

B3. `site/data/members.js` exports `states`, the made-up members the page can sign in as, in its order: signed out
(`null`), nothing to claim, five rewards in three places, one reward, and a number as long as the tile must hold. It
also exports `failsOnce`, the references the stand-in claim fails the first time (B4). The competitions they name are
ones HANS has published (`badge-art`, `exact-amounts`, `fair-split`, `passport-card`, `profile-facts`, `rank-board`
and `tiny-text`); who earned what is invented.

B4. `site/index.html` is the top of the Factory page: the headline, the lead, the agent's one line (its words are a
stand-in here, and its Copy button copies nothing), the three metrics (their numbers are stand-ins) and, under them,
`<div id="claim" hidden>`, the tile's place. Each stand-in says so on the page, and so does the empty place where the
site's robot stands. `kit/kit.css` holds the site's own rules for that part, as they are on the site; `kit/page.css`
changes two things for this page (the hero's fixed height and the robot beside it are not here) and draws the
stand-in labels and the stand-in bar below the hero. `site/demo.js` calls
`mountClaimTile` (section 6) with `root` the tile's place, an `ended` that writes `Claimed 40,250 UBAI. 1 left.` in
the bar's status line, and a stand-in `claim` that answers after 700 milliseconds: `true` (paid), except that each
reference in `failsOnce` answers `false` the first time. A paid reward is then claimed in the stand-in's copy of the
member, as the server would say. Every 2 seconds `demo.js` calls `update` with that copy, as the site does after each
answer from HANS (every 15 seconds). Choosing another member in the bar calls `update(null)`, then `update` with that
member. Until `mount.js` is built, the status line says so and links to `claim/sample.html`.

B5. Fonts. `kit/page.css` loads the kit's two fonts from https://app.joinhans.io, Unbounded for display and Space
Grotesk for text, so `index.html` and `claim/sample.html` both have them. Offline, the page falls back to the
computer's own fonts. The D rules are judged with the real fonts. `tile.css` itself loads nothing (K2).

B6. A line of code is at most 120 characters long (the gate checks every line of every file a task changes).

B7. The common rules of `owed.js` and `run.js`. B7c, B7e and B7g apply to `owed.js` and to `startRun`, `nextRun` and
`runView`; `makeRunner` holds a state and calls the page's `claim` and `change`, as R11 to R15 say.

- a. Each function checks its rules in the order this spec lists them, and when more than one is broken, the first
  decides what is thrown. Every type rule of a list is checked for every entry before any value rule is checked for
  any entry.
- b. A wrong type throws a `TypeError`; a refused value throws a `RangeError`. The message is not part of this spec.
- c. Pure: the same arguments give the same answer, the arguments are left as they were, and the answer is new (it
  shares no object with the arguments).
- d. A record is an object that is not `null` and not an array. A number is a `number` that is finite: `NaN` and the
  infinities are a wrong type. An integer is a number with no fraction.
- e. The data is what `JSON.parse` gives. Other kinds of values (a function, a class instance, a getter, a `Map`) are
  not specified, and what happens with them is not a finding.
- f. Keys the spec does not name are ignored. A named key that is missing is a wrong type.
- g. No clock, no randomness, no network, no storage, no console output.

## 2. What the page hands in: the member's rewards

The record HANS's page builds from what the server says about the signed-in member: `{ payouts, pools }`.

- `payouts`: the member's payout in each competition, `{ competition, amount, status }`. `status` is one of four:
  `claimable` (approved and signed, not claimed yet), `pending` (claimed, and the payment is reserved but not settled:
  a press settles it, as Factory's "Check reward" does today), `claimed` (paid), `waiting` (the payout list is not
  signed yet).
- `pools`: the daily bounties' pay days the member may claim, `{ pool, day, amount, pending }`. Every one listed is
  owed; `pending` is `true` for one that is reserved but not settled (a press settles it).

M1. `member` is a record, or `TypeError`.

M2. Types, each a `TypeError`:

1. `payouts` is an array; every entry is a record; every entry's `competition`, `amount` and `status` are strings;
2. `pools` is an array; every entry is a record; every entry's `pool`, `day` and `amount` are strings, and its
   `pending` is a boolean.

M3. Values, each a `RangeError`:

1. `payouts` has at most 100 entries; every `competition` matches `/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/`; every
   `amount` is an amount (M4); every `status` is `claimable`, `pending`, `claimed` or `waiting`; no `competition`
   comes twice;
2. `pools` has at most 100 entries; every `pool` is `bugs` or `security`; every `day` is a day (M5); every `amount`
   is an amount (M4); no `pool` and `day` together come twice.

M4. An amount is whole UBAI written in digits: `0`, or 1 to 30 digits that do not start with `0`
(`/^(?:0|[1-9][0-9]{0,29})$/`). So `'1250'`, never `1250` (a number is a wrong type), `'01250'`, `'1250.0'`, `'-5'`,
`'+5'`, `' 5'` or `'1e3'`. An amount may be far past what a JavaScript number holds exactly (2 to the power 53).

M5. A day is written `YYYY-MM-DD` (`/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/`) and is a real day of the calendar from
`2000-01-01` to `2099-12-31`: `2028-02-29` is one, `2026-02-29`, `2026-04-31` and `2026-13-01` are not.

M6. A sum is a whole number written the same way, with up to 40 digits (`/^(?:0|[1-9][0-9]{0,39})$/`). Every amount
is a sum. The total of at most 200 amounts is always a sum.

## 3. What is owed, the amounts and the markup: `site/claim/owed.js` (CT-1)

O1. `owed(member)` checks the member (section 2), then returns a new record `{ items, total }`.

O2. `items` is what can be claimed now, each a new record `{ kind, ref, title, amount }`:

| from | when | `kind` | `ref` |
|---|---|---|---|
| a payout | `status` is `claimable` or `pending`, and `amount` is not `'0'` | `payout` | `factory:` and the competition: `factory:badge-art` |
| a pay day | `amount` is not `'0'` (`pending` or not) | `pool` | `pool:`, the pool, `:` and the day: `pool:bugs:2026-12-04` |

Everything else is left out: a payout that is `claimed` or `waiting`, and anything whose amount is `'0'`. Why it is
left out is not the tile's business. `amount` is the entry's own amount, as it is written.

O3. `title`, from checked parts only:

- a payout: the competition with its first character in upper case and every `-` a space: `badge-art` gives
  `Badge art`, `csv-rows` gives `Csv rows`, `9-lives` gives `9 lives`;
- a pay day: `Bug bounty` for `bugs` and `Security bounty` for `security`, then `, `, then the day as its number
  without a leading zero, a space, the month's first three letters (`Jan`, `Feb`, `Mar`, `Apr`, `May`, `Jun`, `Jul`,
  `Aug`, `Sep`, `Oct`, `Nov`, `Dec`), a space and the year: `Bug bounty, 4 Dec 2026`.

The tile never shows a title (D9); the page uses it in its own messages.

O4. The order, which is the order of the claims: payouts first, by `competition` as `<` compares strings; then pay
days, the oldest `day` first, and on the same day `bugs` before `security`.

O5. `total` is the exact sum of the items' amounts, a sum (M6): `'0'` when there is none. Exact means arithmetic on
the digits or with `BigInt`: never through a JavaScript number, which loses digits past 2 to the power 53
(`'9007199254740993'` and `'1'` make `'9007199254740994'`).

O6. The answer never shares an object with the member (B7c).

O7. For the member "Five rewards" in `site/data/members.js`:

```js
{
  items: [
    { kind: 'payout', ref: 'factory:badge-art', title: 'Badge art', amount: '9120' },
    { kind: 'payout', ref: 'factory:passport-card', title: 'Passport card', amount: '25380' },
    { kind: 'pool', ref: 'pool:bugs:2026-12-04', title: 'Bug bounty, 4 Dec 2026', amount: '4500' },
    { kind: 'pool', ref: 'pool:bugs:2026-12-05', title: 'Bug bounty, 5 Dec 2026', amount: '1250' },
    { kind: 'pool', ref: 'pool:security:2026-12-05', title: 'Security bounty, 5 Dec 2026', amount: '60000' },
  ],
  total: '100250',
}
```

O8. `amountText(sum)` checks that `sum` is a string (`TypeError`) and a sum (M6, `RangeError`), and returns it with its
digits in groups of three from the right, joined by `,`, as the Factory page writes numbers: `'0'` gives `'0'`,
`'999'` gives `'999'`, `'1234'` gives `'1,234'`, `'1234567890'` gives `'1,234,567,890'`.

O9. `between(from, to, part)` is the number on its way from one sum to another, for the counting of section 6 (N7).
It checks, in this order: `from` and `to` are strings and `part` is a number (each a `TypeError`); `from` and `to` are
sums (M6) and `part` is an integer from 0 to 10,000 (each a `RangeError`). It returns, as a sum, `from` plus
`(to - from) × part / 10000`, where the division drops its fraction towards zero, so the answer never passes `to` and
moves away from `from` only by whole steps: `between('0', '10', 5000)` is `'5'`, `between('10', '0', 3333)` is `'7'`,
`between('0', '10', 1)` is `'0'`, `between('9', '0', 1)` is `'9'`; `part` 0 gives `from` and 10,000 gives `to`. Exact,
as O5.

O10. `tileMarkup(view)` checks the view, then returns the tile as one string. A view is `{ phase, amount, step, of }`,
checked in this order:

1. `view` is a record; `phase` and `amount` are strings; `step` and `of` are numbers (each a `TypeError`);
2. `phase` is `quiet`, `ready`, `running` or `left`; `amount` is a sum (M6); `step` and `of` are integers; for
   `running`, `step` is from 1 to `of` and `of` is from 1 to 200; for the other three, `step` and `of` are both 0
   (each a `RangeError`).

The phases: `quiet` (nothing to claim), `ready` (something to claim), `running` (claims on their way: `step` of `of`
is the one on its way now) and `left` (the last run ended with some not claimed, and they are still owed). Section 4
says when each holds.

O11. The form, exactly: every element, class and attribute in this order, each attribute written `name="value"` with
one space before it, and nothing between tags, not even a space or a line break. It is shown here on several lines to
be read. `{…}` stands for a part below.

```html
<div class="ct hv-glass" data-phase="{phase}">
  <span class="ct-ring" aria-hidden="true"></span>
  <span class="ct-amount"><img class="ct-coin" src="art/ubai.svg" alt=""><b class="ct-num">{NUMBER}</b></span>
  <span class="ct-label">Your claimable UBAI</span>
  <button class="ct-claim hv-btn hv-btn-primary" type="button"{STATE}>
    <span class="ct-fill" aria-hidden="true"></span><span class="ct-words">{WORDS}</span>
  </button>
  <span class="ct-burst" aria-hidden="true">{COINS}</span>
</div>
```

The parts:

| phase | `{STATE}` | `{WORDS}` |
|---|---|---|
| `quiet` | ` aria-disabled="true"` | `Claim all` |
| `ready` | nothing | `Claim all` |
| `running` | ` aria-disabled="true" aria-busy="true"` | `Claiming {step} of {of}`: `Claiming 3 of 5` |
| `left` | nothing | `Try again` |

- `{NUMBER}`: `amountText(amount)` (O8).
- `{COINS}`: nine `<img src="art/{coin}.svg" alt="">`, where `{coin}` is `hans` for the third, sixth and ninth and
  `ubai` for the others: two UBAI coins to one HANS coin, as the site's own burst throws them.

The button is never `disabled`: a button that cannot be pressed now says so with `aria-disabled`, so it keeps the
keyboard's place, as the Factory page's own Claimed and Claiming buttons do. The tile wears two of the site's classes
(`hv-glass`, and `hv-btn hv-btn-primary` on the button), so it starts in the page's own glass and button look
(`kit/kit.css`).

O12. For `{ phase: 'running', amount: '65750', step: 3, of: 5 }` the answer is these lines joined with nothing between
them:

```html
<div class="ct hv-glass" data-phase="running"><span class="ct-ring" aria-hidden="true"></span>
<span class="ct-amount"><img class="ct-coin" src="art/ubai.svg" alt=""><b class="ct-num">65,750</b></span>
<span class="ct-label">Your claimable UBAI</span>
<button class="ct-claim hv-btn hv-btn-primary" type="button" aria-disabled="true" aria-busy="true">
<span class="ct-fill" aria-hidden="true"></span><span class="ct-words">Claiming 3 of 5</span></button>
<span class="ct-burst" aria-hidden="true"><img src="art/ubai.svg" alt=""><img src="art/ubai.svg" alt="">
<img src="art/hans.svg" alt=""><img src="art/ubai.svg" alt=""><img src="art/ubai.svg" alt="">
<img src="art/hans.svg" alt=""><img src="art/ubai.svg" alt=""><img src="art/ubai.svg" alt="">
<img src="art/hans.svg" alt=""></span></div>
```

O13. No escaping. Every value that reaches the markup has passed O10 (a phase from a closed set, a number written in
digits and commas, two whole numbers) or is this spec's own words, so the markup needs no escaping and `tileMarkup`
adds none. A title, a competition and a day never reach the markup.

O14. `site/claim/sample.html` holds the tile written out by HANS, in six places, each exactly `tileMarkup(view)` and
each under a copy of the metrics: `quiet` with `'0'`; `ready` with `'100250'` (Five rewards); `running` with
`'65750'`, step 3 of 5 (its wrapper sets `--ct-done: 0.4`, N6); `left` with `'60000'`; `ready` with `'1234567890'`;
and `quiet` with `'0'` again. `sample.js` plays their motion as `mount.js` will, so it can be judged before
`mount.js` exists: on the running tile every 1.5 seconds, the pulse (N8) and the next share on its wrapper's
`--ct-done` (0.6, 0.8, 0.2, 0.4 and round again, so the fill grows as L6 says; going back from 0.8 to 0.2 is only the
sample's loop, as a run's share never shrinks), and on the last tile the burst (N8) every 3 seconds. With reduced
motion the share still steps and nothing pulses or bursts. It changes no words and writes no markup. The page uses
`<base href="../">`, so the tile's `art/` paths work from `claim/`.

## 4. One press, one run: `site/claim/run.js` (CT-2)

`startRun()`, `nextRun(state, event)` and `runView(state)`: a pure state machine the tile drives. `makeRunner(options)`:
the thin runner that feeds it and calls the page's `claim`.

R1. An item is what `owed` gives (O2): a record `{ kind, ref, title, amount }` where `kind` is `payout` or `pool`;
`ref` is written as O2 writes it for that kind (`factory:` and a competition of M3's form, or `pool:`, `bugs` or
`security`, `:` and a day (M5)); `title` has 1 to 80 characters; `amount` is an amount (M4) that is not `'0'`.

R2. `startRun()` returns a new `{ phase: 'quiet', owed: [], run: [], next: 0, landed: [], failed: [] }` each time.

R3. A state is a record `{ phase, owed, run, next, landed, failed }`:

- `phase`: `quiet`, `ready`, `running` or `left` (O10);
- `owed`: what the tile shows and a press claims: the latest items the page handed in, without any whose `ref` is in
  `landed`, in their order;
- `run`: the items of the latest run, fixed at its press (`[]` before the first press);
- `next`: while running, the place in `run` of the item on its way; otherwise the length of `run`;
- `landed`: every `ref` that was claimed since the start, in the order they landed;
- `failed`: the refs of the latest run that were not claimed, in their order.

`nextRun` and `runView` check the state first, in this order:

1. Types, each a `TypeError`: `state` is a record; `phase` is a string; `owed` and `run` are arrays, every entry is a
   record and its `kind`, `ref`, `title` and `amount` are strings; `next` is a number; `landed` and `failed` are
   arrays of strings.
2. Values, each a `RangeError`: `phase` is one of the four; every entry of `owed` and of `run` is an item (R1);
   `owed` and `run` have at most 200 entries each; no `ref` comes twice in `owed`, nor twice in `run`; `next` is an
   integer from 0 to the length of `run`; `phase` is `running` when `next` is below the length of `run`, and is not
   `running` otherwise; no `ref` comes twice in `landed`, nor twice in `failed`; every `ref` in `failed` is the `ref`
   of an item of `run`; no item of `owed` has a `ref` that is in `landed`; when `phase` is not `running`, it is the
   phase R5 gives.

R4. Then the event, a record with a `type`: `owed` with `items` (an array of items), `press`, and `landed` and `failed`
with `ref` (a string):

1. Types, each a `TypeError`: `event` is a record; `type` is a string; for `owed`, `items` is an array, every entry is
   a record and its `kind`, `ref`, `title` and `amount` are strings; for `landed` and `failed`, `ref` is a string.
2. Values, each a `RangeError`: `type` is one of the four; for `owed`, every entry is an item (R1), there are at most
   200, and no `ref` comes twice.

A `landed` or `failed` event may carry any string as its `ref`: one that is not the item on its way changes nothing
(R6).

R5. The phase when nothing is running: `left` when a `ref` in `failed` is the `ref` of an item of `owed`; otherwise
`ready` when `owed` is not empty; otherwise `quiet`.

R6. The machine. "Nothing changes" means the new state is equal to the given one.

| event | not running (`quiet`, `ready`, `left`) | running |
|---|---|---|
| `owed` | `owed` becomes the event's items without any whose `ref` is in `landed`, in their order; `phase` as R5 | `owed` becomes as for not running; the run goes on (`phase`, `run` and `next` stay) |
| `press` | with `owed` empty, nothing changes. Otherwise `run` becomes `owed`, `next` 0, `failed` `[]`, `phase` `running`, and the answer's `claim` is the first item of `run` | nothing changes: a second press does nothing |
| `landed` | nothing changes | when `ref` is the `ref` of the item on its way (`run[next]`): it is added to `landed`, the item with that `ref` leaves `owed`, `next` grows by 1, `pulse` is `true`, then R7 |
| `failed` | nothing changes | when `ref` is the `ref` of the item on its way: it is added to `failed`, `next` grows by 1, then R7 |

A `landed` or `failed` whose `ref` is not the item on its way (a stale answer) changes nothing.

R7. After a `landed` or a `failed`: when `next` is still below the length of `run`, the answer's `claim` is
`run[next]`, the next item. Otherwise the run ends: `phase` becomes what R5 gives; `ended` is
`{ landed, left, amount }`, with `left` the number of refs in `failed`, `landed` the number of the run's items that
were claimed (the length of `run` less `left`) and `amount` their exact sum (a sum, M6); and `burst` is `true` when
`failed` is empty.

R8. `nextRun` returns a new record `{ state, claim, pulse, burst, ended }`: `state` the new state; `claim` a new record
equal to the item to claim now, or `null`; `pulse`, `burst` (booleans, `false` unless R6 or R7 says `true`); `ended`
(a new record, or `null`). The given state and event are never changed (B7c).

R9. So: nothing starts without a press; a press while a run is on its way does nothing; the items are claimed one
after another in their order; a failure does not stop the others; nothing is tried again within a run; and a new
list from the page (the page draws again every 15 seconds) never stops, changes or restarts a run.

R10. `runView(state)` checks the state (R3) and returns a new view `{ phase, amount, step, of }` for O10: `phase` the
state's; `amount` the exact sum of the amounts of `owed` (`'0'` when it is empty); while running, `step` is `next`
plus 1 and `of` the length of `run`; otherwise both are 0. So a claim that lands takes its amount off the number at
once.

R11. `makeRunner(options)` checks, in this order, that `options` is a record and that its `claim` and `change` are
functions (each a `TypeError`), and returns `{ owed(items), press(), stop(), state() }`. It holds one state, from
`startRun()`, and calls nothing until one of its methods is called.

R12. Each of `owed(items)` and `press()` feeds one event to `nextRun` (`{ type: 'owed', items }` and
`{ type: 'press' }`), keeps the answer's state, calls `change(answer)` with the whole answer, and then, when the
answer's `claim` is not `null`, calls `claim(item)` once with it. When `nextRun` throws, the method throws the same
error and nothing changed. Neither method returns anything. A `change` that throws (here or in R13) is not specified,
and what happens then is not a finding.

R13. What `claim` returns is taken as a promise (a value that is not one counts as a promise fulfilled with it, and
`claim` throwing counts as a promise rejected with what it threw). When it settles, and never before, nor inside the
call of `claim`: fulfilled with exactly `true` is `{ type: 'landed', ref }`; anything else (fulfilled with another
value, or rejected) is `{ type: 'failed', ref }`, with the item's `ref`. That event is fed as in R12: the answer's
state is kept, `change(answer)` is called, and then the next `claim`, if any. One claim is on its way at a time.

R14. `stop()`: from then on nothing is fed, and neither `change` nor `claim` is called again: `owed` and `press` do
nothing, and a claim that settles later is ignored. A second `stop()` does nothing. The page stops a runner when the
member signs out, and makes a new one.

R15. `state()` returns a new copy of the state the runner holds. The runner starts no timer and tries nothing again on
its own: only a press starts claims (R9).

## 5. The look and the motion: `site/claim/tile.css` (CT-3)

The file styles the markup of O11 in its place under the metrics, in each phase, with the attributes and the custom
property that `mount.js` sets on `.ct`: `data-pulse` and `data-burst` (each `a` or `b`, N8) and `--ct-done` (N6).
`claim/sample.html` shows all of it (O14). The K rules are read from the file as text; the D and L rules are judged
by eye. The tests take out every comment and empty every string first: what a comment or a string says counts for
nothing. A rule is a list of selectors and a block of declarations; a declaration is a name, a colon and a value.

K1. Scope. Every name of this tile starts with `ct`. Every selector, inside `@media` and `@supports` too, starts with a
class that is `ct` or begins with `ct-`: `.ct`, `.ct-claim`, `.ct[data-phase="ready"] .ct-num`, `.ct-burst img`. After
a sibling combinator (`+` or `~`, outside brackets) the next part starts with such a class too. So the file cannot
touch the page it is added to, or restyle the site's own classes anywhere but inside the tile: no `:root`, `html`,
`body`, `*`, `.hv-…` or element at the start of a selector.

K2. At-rules: only `@keyframes`, `@media` and `@supports`, and a `@keyframes` name starts with `ct-`. The tile loads
nothing of its own: no `url(`, `src(`, `image(`, `image-set(`, `cross-fade(`, `element(` or `paint(`. No
`!important`, no `\` outside a string, no rule inside a rule, and nothing that is neither a rule nor an at-rule.

K3. Colours.

- a. A `var()` names a token defined in `site/kit/tokens.css` (`--hv-…`) or a custom property of the file's own, whose
  name starts with `--ct-`. Every custom property the file defines starts with `--ct-`: no `--hv-` one, and not the
  kit's `--r` or `--spec` either (for the corners, write `border-radius: 20px`).
- b. No `#` in a value: no hex colour.
- c. No colour function but `rgb()` and `rgba()`: no `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`,
  `oklch()`, `color()`, `color-mix()`, `light-dark()`, `device-cmyk()` or `contrast-color()`.
- d. An `rgb()` or `rgba()` is written with commas, red, green and blue as whole numbers, and an optional alpha (a
  number or a percentage): `rgba(98, 160, 255, .5)`. Its red, green and blue are one of the listed triples below.
- e. No colour name in a value, as a word on its own: no `white`, `navy`, `gold`, no system colour such as `Canvas`,
  and no prefixed colour word such as `-webkit-link`. `transparent`, `currentColor` and `inherit` are fine. Custom
  property names and `ct-` names are not read as words.
- f. No `hue-rotate(` and no `invert(` in a value: the tile stays blue.

The listed triples: the kit's colours, and the few the Factory page's own styles add.

| red, green, blue | where it comes from |
|---|---|
| 2, 5, 13 | `--hv-bg` |
| 7, 16, 39 | `--hv-navy` |
| 12, 26, 61 | `--hv-navy2` |
| 31, 79, 184 | `--hv-royal` |
| 61, 123, 255 | `--hv-azure` |
| 98, 160, 255 | `--hv-blue` |
| 148, 195, 255 | `--hv-sky` |
| 207, 227, 255 | `--hv-ice` |
| 234, 243, 255 | `--hv-ice2` |
| 238, 244, 255 | `--hv-paper` |
| 179, 196, 226 | `--hv-muted` |
| 125, 144, 182 | `--hv-dim` |
| 90, 108, 146 | `--hv-faint` |
| 220, 235, 255 | `--hv-amount` |
| 143, 192, 255 | `--hv-live` |
| 160, 200, 255 | `--hv-line`, `--hv-line-2` |
| 10, 22, 52 | `--hv-glass` |
| 255, 255, 255 | `--hv-glass-hi`, light |
| 0, 0, 0 | shadows |
| 235, 244, 255 | the kit's glass: the hairline of light |
| 120, 170, 255 | the kit's glass: the inner glow |
| 140, 190, 255 | Earn's first metric: the number's glow; the live dot |
| 200, 225, 255 | the kit's primary button: its ring |
| 220, 236, 255 | the kit's primary button: its ring under the pointer |
| 40, 90, 200 | the kit's primary button: its inner shade |
| 246, 250, 255 | the kit's primary button: its top |
| 156, 196, 255 | the kit's primary button: its foot |
| 6, 18, 46 | the kit's primary button: its words |

K4. Lengths. Every number with a unit in a value is in `px`, `em`, `%`, `deg`, `turn`, `s`, `ms` or `fr`: no `rem`,
`vw`, `vh`, `pt` or any other unit. A zero length is written `0`, never `0px` or `0em` (a zero time, angle or
percentage keeps its unit: `0s`, `0deg`, `0%`). K4 reads declarations; the query of an `@media` is not a declaration.

K5. Motion.

- a. A keyframe sets only `opacity`, `transform`, `filter` and `animation-timing-function`.
- b. A transition is written with the `transition` shorthand (not with `transition-property` or
  `transition-duration`). Each of its items names exactly one property, written out: `opacity`, `transform` or
  `filter`. `transition: none` is fine. So there is no `transition: all`, and no item without a property.
- c. An animation is written with the `animation` shorthand: `animation-name`, `animation-duration`,
  `animation-iteration-count`, `animation-timeline`, `animation-range` and `animation-composition` are not written on
  their own (the other longhands, such as `animation-delay`, may be). Each item names one `@keyframes` of the file and
  has a duration. One that does not repeat (no count, or `1`) lasts from 120 to 1,100 milliseconds; one that repeats
  forever (`infinite`) lasts from 3 to 8 seconds; there is no other count. A delay in the `animation` shorthand is not
  negative. `animation: none` is fine.

K6. Reduced motion. The file has a block `@media (prefers-reduced-motion: reduce)`. In it, `.ct` and `.ct *` each get
`animation: none` and `transition: none`, and `.ct-burst` gets `display: none`. Every selector that has an `animation`
or a `transition` other than `none` outside the block is also in the block, written the same, with that property
`none`, in a rule that comes after it in the file. Written the same, the two weigh the same, so the later one wins.
The block itself sets no `animation` or `transition` other than `none`.

K7. The button. A rule `.ct-claim`, outside any at-rule, sets `min-height` to at least `44px`. A rule
`.ct-claim:focus-visible`, outside any at-rule, sets an `outline` that can be seen: none of its words is `0`, `none` or
`hidden`. A `position` value is a plain word, and it is never `fixed`.

K8. The phone. The file has a block `@media (max-width: 640px)`, and in it a rule `.ct-claim` sets `width: 100%`.

K9. Nothing in the way. Rules `.ct-ring` and `.ct-burst`, outside any at-rule, each set `pointer-events: none`, so the
ring and the coins never take a press meant for the button.

K10. A rule `.ct`, outside any at-rule, sets `max-width: 540px`, the metrics row's own. The file is at most 10,000
bytes.

The look, by eye. `reference/claim-tile.svg` is HANS's picture of the target in its place, each phase, with its
measures.

D1. Place. The tile sits right under the metrics, 12 pixels below them (their own gap), as wide as their row (K10),
left-aligned with it.

D2. Glass. The kit's glass the tile wears (`hv-glass`), with the metrics' own corners, 20 pixels
(`border-radius: 20px`, K3a), and their padding, 16 pixels top and bottom and 18 left and right. With something to
claim (`ready`, `running`, `left`) its edge holds a soft light at rest, so the eye finds it: a 1 pixel ring of
`--hv-line-2` and an outer glow of `--hv-blue` at a quarter strength, blurred 26 pixels (the two shadows
`0 0 0 1px var(--hv-line-2)` and `0 0 26px rgba(98, 160, 255, .25)`), added after the glass's own four shadows of
`kit/kit.css`, which stay. `quiet` has the metrics' glass alone.

D3. Inside, one row: the coin (22 pixels) and the number on one line at the top left, 8 pixels apart, and the label 4
pixels under them; the button on the right, centred on the tile's height, at least 16 pixels from them.

D4. The number: the display font at 24 pixels, weight 600, letter spacing -0.02em, tabular figures, as the metrics'
own. With something to claim it is `--hv-amount` with the glow of the first metric's number, as `kit/kit.css` has
it (`text-shadow: 0 0 22px rgba(140, 190, 255, .35)`); `quiet` sets it in `--hv-muted` without the glow. It never
wraps or clips: `1,234,567,890` fits on one line at every width down to 320 pixels (20 pixels on phones, D7).

D5. The label: as the metrics' labels, 12.5 pixels, `--hv-dim`, letter spacing 0.03em (11 pixels on phones, as
theirs).

D6. The button: the kit's primary button, 48 pixels high, its words on one line, in tabular figures. Its width does
not change through a run: with tabular figures it is as wide as `Claiming 188 of 188` needs (a run holds up to 200
claims, O10 and R3), which with the real fonts is 188 pixels (the words' 140 and the kit's 24 on each side), so
nothing moves while the words change. `quiet`: dimmed, as the kit dims a button that cannot be pressed. `running`: not
dimmed, the busy cursor (`progress`), and the fill (L6) behind the words in a deeper blue, the words readable over it
at every share.

D7. The phone, 640 pixels wide and under: the tile spans the width, as the metrics row does, 8 pixels under it (their
own gap there), padding 12 pixels top and bottom, 14 left and right; the number and the label on top, the button 12
pixels under them at the full width (K8), at least 44 pixels high (K7). The number at 20 pixels and the label at 11.

D8. Focus: the button shows the kit's focus ring (2 pixels of `--hv-sky`, 3 pixels away) when the keyboard reaches it
(K7).

D9. Nothing else as copy: no helper line, no list of what is owed, no titles. The words of O11 and the number are all
the tile says. A member with nothing to claim still sees the tile, quiet, with 0.

D10. How close it comes to the house look is graded by HANS at the end, by eye, against `reference/claim-tile.svg` and
the design reference, https://docs.joinhans.io/brandkit/components

The motion, by eye (L for the tile's life). Every motion uses the kit's curves (`--hv-ease`, `--hv-spring`)
unless a rule names another.

L1. Arrival. When the tile first shows (the first draw, N4), it rises 12 pixels and fades in, in 600 milliseconds,
with `--hv-ease`.

L2. The count up. When the number grows it counts up (N7: 1,800 milliseconds for the count up of the first draw, with
the stats above it, 900 for every other move up). The kit's curve: fast, then easing into its value.

L3. The roll down. When a claim lands the number rolls down to what is left (N7, 500 milliseconds), and the number
dips 3 pixels and springs back (`--hv-spring`, about 400 milliseconds), with each pulse (L4).

L4. The pulse, each time `data-pulse` changes (one landed claim): the ring (`.ct-ring`, a line of light on the tile's
edge and corners that cannot be seen at rest: 1 pixel of the lines' blue, the triple 160, 200, 255, at 0.9, and a glow
of `--hv-blue` at 0.6 blurred 22 pixels, the two shadows `0 0 0 1px rgba(160, 200, 255, .9)` and
`0 0 22px rgba(98, 160, 255, .6)`) grows from 1 to 1.05 times its size while it fades from 0.8 to nothing, in 600
milliseconds with `--hv-ease`; the coin hops 4 pixels up at 1.15 times its size and lands (`--hv-spring`, about 450
milliseconds).

L5. The burst, each time `data-burst` changes (every claim of a run landed): the nine coins, 22 pixels at their full
size, start together at the button's centre, small (0.3 times their size), and each flies to its own end point in the
table below, turning, growing to its full size and fading out in the last third, all in 900 milliseconds with
`--hv-ease`. At rest no coin can be seen. Coin 1 is the first `img` of `.ct-burst` (O11). The end points are in
pixels from the button's centre, x to the right and y downwards, so each is 76 to 141 pixels away, up or to the side;
the turn is the coin's rotation when it gets there.

| coin | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| x | -128 | -84 | -30 | 26 | 78 | 118 | 136 | -140 | -4 |
| y | -58 | -96 | -128 | -134 | -104 | -62 | -14 | -8 | -76 |
| turn | -200deg | 160deg | -120deg | 220deg | -180deg | 140deg | -240deg | 200deg | -150deg |

L6. The fill. While `running`, `.ct-fill` covers the share `--ct-done` of the button from its left edge, under the
words: a gradient from `--hv-blue` at the top to `--hv-azure` at the foot, both at 0.7
(`linear-gradient(180deg, rgba(98, 160, 255, .7), rgba(61, 123, 255, .7))`). It grows to each new share with a
`transform` (a scale on the x axis, from the left edge) in 400 milliseconds with `--hv-ease`. `tile.css` reads the
share as `var(--ct-done, 0)` and never sets `--ct-done` itself: `mount.js` sets it on `.ct` (N6), and the sample on
the running tile's wrapper (O14). When the run ends the fill goes at once, with no shrinking transition; it cannot be
seen in the other phases.

L7. Alive at rest. While `ready` or `left`, the coin breathes (1 to 1.06 times its size and back) on a loop of 4
seconds, easing in and out (`ease-in-out`); nothing else moves at rest. `quiet` is still.

L8. Under the pointer the tile lifts 4 pixels with `--hv-spring` and settles back when the pointer leaves, as the
metrics do. The button lifts as the kit's own does (2 pixels, with the kit's light sweeping across it, its `::after`)
only in the `ready` and `left` phases: in `quiet` and `running` it does not lift and no light sweeps across it, even
under the pointer.

L9. Calm. Nothing blinks: no part that can be seen fades under 0.35 opacity and back within half a second (the ring
of L4 and the coins of L5 cannot be seen at rest: they only flash out and are gone). Nothing moves the layout: only
`opacity`, `transform` and `filter` move (K5). The words change at once.

L10. Reduced motion: nothing moves at all. No arrival, no pulse, no burst (K6), no breathing, no lift of the tile or
of the button, and no light sweeping across the button (its `::after`, `.ct-claim::after`, which `.ct *` does not
reach); the number is at its value at once (N7) and the fill jumps to its share.

A hint, not a rule: an animation whose fill mode is `both` or `forwards` keeps its last frame's `transform`, which would
hold a later lift or hop on the same element still; `backwards` (or none) leaves it free once it ends. To play the
pulse again on the next change, give `data-pulse="a"` and `data-pulse="b"` two `@keyframes` with the same frames: a new
animation name starts the animation again.

## 6. The tile on a page: `site/claim/mount.js` (CT-4)

N1. `mountClaimTile(options, env)`. `env` is optional: `{ window }`, the page's own when missing (so tests can drive
it). `options` is checked in this order, before anything else happens: `options` is a record; `root` is an object that
is not `null` (the element of the tile's place); `claim` is a function; `ended` is missing, `null` or a function (each
a `TypeError`). It
returns `{ update(member), destroy() }`, and adds one `click` listener on `root`, and nothing else, until `update`
draws. The options:

- `root`: the element the tile goes in; the page keeps it `hidden` until the tile shows;
- `claim(item)`: the page's own claim of one item (R13);
- `ended({ landed, left, amount })`: told when a run ends (N11), so the page can say so in its own words.

N2. The DOM. `mount.js` uses only what this list names, and may also read an element's `tagName`, `parentElement` and
`children`. The stand-in page `tests/public/fake-dom.mjs` has exactly this: writing anything else there throws a
`TypeError`, reading anything else gives `undefined`, and reading or setting a `style` property the list does not
name throws a `TypeError`.

- `window`: `performance.now()`, `matchMedia(query).matches`, `requestAnimationFrame(callback)`,
  `cancelAnimationFrame(id)`;
- an element: `getAttribute`, `setAttribute`, `removeAttribute`, `hasAttribute`, `hidden`, `innerHTML`, `textContent`,
  `style` (`setProperty`, `getPropertyValue`, `removeProperty`), `contains(node)`, `closest(selector)`,
  `querySelector(selector)`, `addEventListener`, `removeEventListener`;
- a selector: one compound of a tag name, `.class`, `[name]` and `[name="value"]` parts, such as `.ct-claim`;
- an event: `type`, `target`.

N3. `update(member)`:

1. `null` means the member signed out (N9);
2. otherwise it calls `owed(member)` (CT-1). When that throws, `update` throws the same error and nothing changed;
3. it hands the items to the runner (`owed(items)`, R12) and draws what the runner says (N4 to N8).

`update` returns nothing. Every answer of the runner is drawn, whether it comes from `update`, a press or a claim that
settled.

N4. The first draw, when the tile is not on the page (the first `update` with a member, and the first after a sign
out): `root.innerHTML = tileMarkup(runView(state))` (CT-1, CT-2), then `--ct-done` (N6), then `root.hidden = false`.
That is the only markup `mount.js` ever writes; emptying `root` (N9, N12) is the one other write of `innerHTML`. Then,
when the amount is not `'0'`, the number counts up from 0 (N7).

N5. Every later draw changes, without writing markup, only what differs from what the tile shows:

- `data-phase` of `.ct`, to the view's phase;
- `aria-disabled` and `aria-busy` of `.ct-claim`, as O11's `{STATE}` writes them for that phase (one that `{STATE}`
  does not write is removed);
- the text of `.ct-words` (`textContent`), to O11's `{WORDS}`;
- `--ct-done` (N6), and the number (N7).

So the tile and its button are never replaced while they show, and the keyboard's place stays on the button.

N6. `--ct-done` is set on `.ct` with `style.setProperty`: while `running`, the share of the run that has settled,
`(step - 1) / of`, rounded to 4 decimal places and written as a plain number (`0`, `0.4`, `0.6667`); in the other
phases `0`.

N7. The number is the text of `.ct-num`. When a draw's amount differs from where the number is going, a move starts
from the number it shows at that moment to the new amount:

- up: 1,800 milliseconds for the count up of N4 itself, 900 for every other move up;
- down: 500 milliseconds.

A move begins by writing `amountText(from)` at once. Then each frame, one `requestAnimationFrame` at a time, reads
`now` from `window.performance.now()` (the move's `start` was read when it began), takes
`k = min(1, (now - start) / duration)` and writes `amountText(between(from, to, part))` with
`part = Math.round(10000 × (1 - (1 - k) ** 4))`, the kit's curve. When `k` is 1, the text is `amountText(to)` and the
move ends: no more frames. A new move cancels the frame the last one waits for. With reduced motion
(`window.matchMedia('(prefers-reduced-motion: reduce)').matches`, asked when a move would begin), the text becomes
`amountText(to)` at once and no frame is asked. Nothing is written when the text would not change.

N8. Pulse and burst. When an answer has `pulse` `true`, `.ct` gets `data-pulse`: `a` when it has none or has `b`, `b`
when it has `a`, so each landed claim changes it. When an answer has `burst` `true`, `data-burst` changes the same way.
With reduced motion (asked each time) neither is set.

N9. `update(null)`: the runner stops (R14) and a new one is made; a frame that waits is cancelled; `root.innerHTML` is
set to `''` and `root.hidden` to `true`. The next `update` with a member is a first draw again (N4).

N10. The press. A `click` heard on `root` whose target is the `.ct-claim` button or inside it (`closest`) is the
runner's `press()`. Nothing else presses: not `update`, not the focus, not a key or a pointer going down, not a frame.
A press while running or with nothing owed does nothing (R6).

N11. When an answer's `ended` is not `null`, after drawing it `mount.js` calls `ended` with a new record
`{ landed, left, amount }`, when `ended` was given. An `ended` that throws is not specified, and what happens then is
not a finding.

N12. `destroy()` stops the runner, cancels a frame that waits, takes away its listener, empties `root` and hides it.
After it, `update` does nothing, and a second `destroy()` does nothing.

N13. `mount.js` listens for nothing but N1's one `click` listener, writes nothing to the console, to storage or to
the address, makes no network call and starts no timer (`requestAnimationFrame` only), and nothing it writes as text
comes from anywhere but `amountText` and O11's words.

## 7. What HANS does, not you

After grading, HANS brings the accepted files into the site and wires them in: the member's record of section 2 from
what the server already sends the Factory page about the signed-in member; the real `claim(item)`, which is the
Factory page's own claim of one competition payout or one pay day (its checks, its journal, the chain, the page's
messages); the tile's place under the real metrics, with the room the hero needs for it; and the coins' addresses on
the site. That is the money path, and it stays HANS's own. A submission that adds a server, an API call, a wallet step
or anything that pays is outside every task's paths and is refused by the gate.

## 8. Together (CT-V1)

T1. The page works end to end with the four merged pieces: each made-up member in the bar; a run of five with one
that fails, then Try again; a press during a run; a member chosen during a run; the keyboard (Tab to the button, Enter,
Space); reduced motion; a window 320 pixels wide; and the six tiles of `claim/sample.html`.

T2. The files B1 marks "nobody" are as they were.

T3. K1 to K10 still hold after every fix, and every public test passes.
