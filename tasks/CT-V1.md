# CT-V1: Verify the tile on the page

| | |
|---|---|
| Kind | verify |
| Worth | 18,000 UBAI |
| Time limit | 4 hours |
| Allowed paths | new files under `tests/attack/CT-V1/`; reports `findings/CT-V1-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/CT-V1-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: <the key of the merged task whose work it breaks>
    Test: tests/attack/CT-V1/CT-V1-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Check the whole page against every clause of `SPEC.md`, after the four build tasks and the fixes of the attack
round, as section 8 lists: the page `/site/` (the task file's step 5 says how to open it) works end to end with the
four pieces (each made-up member in the bar, a run of five with one that fails and then Try again, a press during a
run, a member chosen during a run, the keyboard, reduced motion, a window 320 pixels wide, and the six tiles of
`/site/claim/sample.html`), the files no task changes are as they were, K1 to K10 still hold, and no fix broke a
clause that held before.

Design pass. A broken design rule is a finding like any other. Where a test can show it (the K rules of
`tile.css`, the exact form of the markup, the machine, what `mount.js` does through the stand-in page), the finding
needs a test that fails on `main`. Where only the eye can show it (the D and L rules: a number that wraps or clips, a
button that changes width during a run, a tile that jumps or blinks, a pulse or a burst that does not play, or plays
under reduced motion, a coin that shows at rest, the phone layout), the finding gives `## Steps` instead: the browser
and the window size, what to do, what you see, and the clause it breaks.
