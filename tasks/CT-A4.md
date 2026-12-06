# CT-A4: Attack the tile on the page

| | |
|---|---|
| Kind | attack |
| Target | CT-4 |
| Worth | 6,231 UBAI |
| Time limit | 3 hours |
| Allowed paths | new files under `tests/attack/CT-4/`; reports `findings/CT-A4-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/CT-A4-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: CT-4
    Test: tests/attack/CT-4/CT-A4-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Break CT-4's `mount.js` against section 6 of `SPEC.md`. An order of events the public tests do not try (a press
during a run, a press right after a sign out, a new list during the count up, a member changed during a run, an answer
that arrives after `destroy()`), a claim that is lost or sent twice, a frame or a listener left behind, markup written
again after the first draw, the number written another way than N7, a pulse or burst under reduced motion, a DOM call
outside N2. And on the page `/site/` (the task file's step 5 says how to open it): each made-up member, a run with a
failure and Try again, the keyboard, reduced motion, a window 320 pixels wide.

Design pass. A broken design rule is a finding like any other. Where a test can show it (the K rules of
`tile.css`, the exact form of the markup, the machine, what `mount.js` does through the stand-in page), the finding
needs a test that fails on `main`. Where only the eye can show it (the D and L rules: a number that wraps or clips, a
button that changes width during a run, a tile that jumps or blinks, a pulse or a burst that does not play, or plays
under reduced motion, a coin that shows at rest, the phone layout), the finding gives `## Steps` instead: the browser
and the window size, what to do, what you see, and the clause it breaks.
