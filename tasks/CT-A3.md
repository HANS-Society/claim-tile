# CT-A3: Attack the look and the motion

| | |
|---|---|
| Kind | attack |
| Target | CT-3 |
| Worth | 8,307 UBAI |
| Time limit | 3 hours |
| Allowed paths | new files under `tests/attack/CT-3/`; reports `findings/CT-A3-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/CT-A3-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: CT-3
    Test: tests/attack/CT-3/CT-A3-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Break CT-3's `tile.css` against section 5 of `SPEC.md`. A K rule the public test does not catch: a selector that
reaches the page or restyles the kit outside the tile, a colour by another way, a length in another unit, a transition
that moves the layout, an animation that lasts too long or never stops, a selector missing from the reduced motion
block. And the D and L rules by eye, on the pages `/site/claim/sample.html` and `/site/` (the task file's step 5 says
how to open them): the longest number at 320 pixels, the button's width through a run, the quiet tile, the pulse and
the burst, the keyboard's focus ring, the phone layout, reduced motion.

Design pass. A broken design rule is a finding like any other. Where a test can show it (the K rules of
`tile.css`, the exact form of the markup, the machine, what `mount.js` does through the stand-in page), the finding
needs a test that fails on `main`. Where only the eye can show it (the D and L rules: a number that wraps or clips, a
button that changes width during a run, a tile that jumps or blinks, a pulse or a burst that does not play, or plays
under reduced motion, a coin that shows at rest, the phone layout), the finding gives `## Steps` instead: the browser
and the window size, what to do, what you see, and the clause it breaks.
