# CT-3: The look and the motion

| | |
|---|---|
| Kind | build |
| Worth | 36,000 UBAI |
| Time limit | 4 hours |
| Depends on | none |
| Allowed paths | `site/claim/tile.css`, `tests/unit/css.test.mjs` |
| Packages | none |
| Tests to pass | `tests/public/css.test.mjs` |

Style the tile in `site/claim/tile.css`, as section 5 of `SPEC.md` describes. Add your own tests in
`tests/unit/css.test.mjs` (read the file as text, as the public test does).

Start from `reference/claim-tile.svg`, HANS's picture of the target in its place with its measures, and from
`site/claim/sample.html`, which shows the exact markup in each phase under a copy of the metrics, the longest number,
the pulse and the fill's next share on the running tile every 1.5 seconds and the burst on the last tile every 3
seconds. The tile already wears
the kit's glass and primary button (`site/kit/kit.css`, the site's own rules): build on them, with the kit's tokens
(`site/kit/tokens.css`) and the design reference, https://docs.joinhans.io/brandkit/components

The K rules are tested; the D and L rules are graded by eye, so look at the page `/site/claim/sample.html` (the task
file's step 5 says how to open it): with reduced motion on, in a window 320 pixels wide and one 640 pixels wide, with
the keyboard on each button, and with the pointer over each tile.
