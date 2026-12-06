# CT-2: One press, one run of claims

| | |
|---|---|
| Kind | build |
| Worth | 27,000 UBAI |
| Time limit | 3 hours |
| Depends on | none |
| Allowed paths | `site/claim/run.js`, `tests/unit/run.test.mjs` |
| Packages | none |
| Tests to pass | `tests/public/run.test.mjs` |

Build `startRun`, `nextRun` and `runView`, the machine, and `makeRunner`, the runner that feeds it, in
`site/claim/run.js`, as section 4 of `SPEC.md` describes. Add your own tests in `tests/unit/run.test.mjs`.

The table in R6 is the whole machine: every cell counts, and so does an answer that is not for the item on its way
(a stale answer changes nothing). Nothing starts without a press, a second press during a run does nothing, and a new
list from the page never stops or restarts a run (R9). For the runner, an answer counts only once its promise settles,
never inside the call of `claim` (R13), one claim is on its way at a time, and after `stop()` nothing is called again
(R14). `tests/public/fake-dom.mjs` has `handClaims()`, claims you answer by hand, and `settle()`.
