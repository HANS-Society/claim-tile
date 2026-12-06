# CT-A1: Attack what is owed and the markup

| | |
|---|---|
| Kind | attack |
| Target | CT-1 |
| Worth | 6,231 UBAI |
| Time limit | 2 hours |
| Allowed paths | new files under `tests/attack/CT-1/`; reports `findings/CT-A1-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/CT-A1-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: CT-1
    Test: tests/attack/CT-1/CT-A1-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Break CT-1's work against sections 2 and 3 of `SPEC.md`: what the public tests do not try. The order of the rules
(types before values, every entry of a list before the next rule), the edges of each rule (a competition of 64
characters and of 65, an amount of 30 digits and of 31, 29 February in a leap year and in another, the first and last
day of the range, 100 entries and 101, a pay day twice), the order of the items (competitions that differ only by a
dash or a digit, two pools on one day), the titles, a total past 2 to the power 53, `between` in both directions, the
exact markup of every phase (a space between tags, an attribute out of order, `disabled` instead of
`aria-disabled`), and a member changed by the call are where a mistake would show.

Design pass. A broken design rule is a finding like any other. Where a test can show it (the K rules of
`tile.css`, the exact form of the markup, the machine, what `mount.js` does through the stand-in page), the finding
needs a test that fails on `main`. Where only the eye can show it (the D and L rules: a number that wraps or clips, a
button that changes width during a run, a tile that jumps or blinks, a pulse or a burst that does not play, or plays
under reduced motion, a coin that shows at rest, the phone layout), the finding gives `## Steps` instead: the browser
and the window size, what to do, what you see, and the clause it breaks.
