# Guide content for wooter.com/guides

The guide pages on wooter.com can read their content from `guides.json` in this repo. The store keeps a built-in copy of each guide and serves it whenever this file is switched off, cannot be read or fails a check.

Whether the store reads this file is a setting on the store. With no address set there, the store serves its built-in guides only.

## Change or add a guide

1. Make a branch.
2. Edit a file in `src/`, or add a new one. The file name is the slug: `src/jersey-size-chart.json` is wooter.com/guides/jersey-size-chart.
3. Add a new slug to `order.json`. The order there is the order on wooter.com/guides.
4. Run `node build.mjs` and commit the result with your change.
5. Open a pull request. It can be merged once the check passes.

When the file is switched on, wooter.com shows a merged change within about ten minutes. No release of the store is needed.

## What else can be set, in `extras.json`

- `removed`: slugs to take off wooter.com.
- `categoryGuides`: the guide links shown on a category page, as category slug to a list of guide slugs. A category not listed keeps the links built into the store.
- `photos`: product path to photo URL, for a product the store has no guide photo for yet.

## Checks

wooter.com refuses the whole file when one check fails, and keeps serving its last good copy. `check.mjs` runs the same checks here, and `build.mjs` writes nothing that fails them. The store has its own copy of these checks. Keep the two in step.

Three commands run on every pull request and on `main`:

- `node check.mjs` checks the `guides.json` on disk exactly as it is, with its own date and its real size, and lists every problem.
- `node build.mjs --check` fails when `guides.json` is not, byte for byte, what `src/` builds. Only the date at the top may differ.
- `node --test "test/*.test.mjs"` runs the regression cases in `fixtures/feedFixtures.mjs` against `check.mjs`.

The store runs the same `feedFixtures.mjs` against its own checks, so a case that passes one side and fails the other shows the two have drifted. Change the cases here first, then copy the file to the store in the same change. The store's test holds the file's SHA-256, and the test here prints it.

## Rules for publishing

- Nothing lands on `main` except through a pull request.
- The check must pass before a pull request can be merged.
- A content change, meaning anything in `src/`, `order.json`, `extras.json` or the built `guides.json`, can be merged on a passing check.
- A change to the checks, the build script, the regression cases, the workflows or `CODEOWNERS` needs approval from engineering. `.github/CODEOWNERS` lists who.
- No force pushes to `main`.
- Nothing secret goes in this repo. It is public.

## Limits

- Every link must be a path on wooter.com, such as `/category/basketball`: one leading slash, no `//`, no `.` or `..` step. A full URL makes the store reject the whole file.
- Photos must be in Wooter's own photo storage. The three accepted addresses are listed at the top of `check.mjs`.
- No `<` or `>` in any text. Dates are real days: `updated` as `2026-12-08`, a price's `checked` as `December 8, 2026`. No slug twice. The file stays under 2 MB.
- A new kind of section, a new component or a design change still needs a release of the store.
- Five early guides (baseball, softball, volleyball, cheer and wrestling "best of" pages) are not in `src/` yet. They are served from the store's built-in copy.
