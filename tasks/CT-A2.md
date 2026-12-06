# CT-A2: Attack the run of claims

| | |
|---|---|
| Kind | attack |
| Target | CT-2 |
| Worth | 6,231 UBAI |
| Time limit | 2 hours |
| Allowed paths | new files under `tests/attack/CT-2/`; reports `findings/CT-A2-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/CT-A2-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: CT-2
    Test: tests/attack/CT-2/CT-A2-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Break CT-2's work against section 4 of `SPEC.md`: what the public tests do not try. Every cell of R6 (an answer for
another item, an answer when nothing runs, a press with nothing owed, a list during a run that drops the item on its
way), the end of a run (`ended`, `burst`, the phase R5 gives), the checks of R3 and R4 in their order, and a state
or an event changed by the call. For the runner: a claim answered twice, a claim that throws or returns something that
is not a promise, an answer that settles after `stop()`, two claims on their way at once, a claim called before
`change`, or anything that starts without a press.

Design pass. A broken design rule is a finding like any other. Where a test can show it (the K rules of
`tile.css`, the exact form of the markup, the machine, what `mount.js` does through the stand-in page), the finding
needs a test that fails on `main`. Where only the eye can show it (the D and L rules: a number that wraps or clips, a
button that changes width during a run, a tile that jumps or blinks, a pulse or a burst that does not play, or plays
under reduced motion, a coin that shows at rest, the phone layout), the finding gives `## Steps` instead: the browser
and the window size, what to do, what you see, and the clause it breaks.
