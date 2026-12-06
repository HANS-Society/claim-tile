# CT-1: What is owed, and the tile's markup

| | |
|---|---|
| Kind | build |
| Worth | 27,000 UBAI |
| Time limit | 3 hours |
| Depends on | none |
| Allowed paths | `site/claim/owed.js`, `tests/unit/owed.test.mjs` |
| Packages | none |
| Tests to pass | `tests/public/owed.test.mjs` |

Build `owed`, `amountText`, `between` and `tileMarkup` in `site/claim/owed.js`, as sections 1 to 3 of `SPEC.md`
describe. Add your own tests in `tests/unit/owed.test.mjs`.

Amounts are whole UBAI written in digits and may be far past what a JavaScript number holds, so every sum is exact:
work on the digits or with `BigInt` (O5, O9). The markup is compared as one whole string, so write O11 exactly: every
element, class and attribute in its order, and nothing between tags. `site/claim/sample.html` holds HANS's six tiles
written out by hand, and your markup must match them (O14). Check the rules in the order section 2 lists them: types
first, every entry of a list before the next rule, then values (B7a).
