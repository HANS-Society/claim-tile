# CT-4: Put it on the page

| | |
|---|---|
| Kind | build |
| Worth | 27,000 UBAI |
| Time limit | 4 hours |
| Depends on | CT-1, CT-2, CT-3 |
| Allowed paths | `site/claim/mount.js`, `tests/unit/mount.test.mjs` |
| Packages | none |
| Tests to pass | `tests/public/mount.test.mjs` |

Build `mountClaimTile` in `site/claim/mount.js`, as section 6 of `SPEC.md` describes, from the three merged pieces:
`owed`, `amountText`, `between` and `tileMarkup` (CT-1), the machine and the runner (CT-2), and the look of `tile.css`
(CT-3). Add your own tests in `tests/unit/mount.test.mjs`, driven through the stand-in page
`tests/public/fake-dom.mjs` (`makeStage`), which has exactly the DOM of N2, a clock you move, and claims you answer by
hand.

Then see it on the page `/site/` (the task file's step 5 says how to open it): each made-up member in the bar, a run
of five where one fails and then Try again, a second press during a run, another member chosen during a run, the
keyboard (Tab to the button, Enter, Space), reduced motion, and a window 320 pixels wide.
