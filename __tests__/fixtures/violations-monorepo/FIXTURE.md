# violations-monorepo fixture

Single-package monorepo (`alpha`) with one seeded violation per checker. **Do not "fix" the listed violations — they are load-bearing for the integration tests.**

Seeded violations:
- `node-version`: `.nvmrc` pins Node `20`, but `package.json#engines.node` requires `>=22.0.0`. The pin does not satisfy the engines range. Violation reported against `.nvmrc`.
- `test-alignment`: `packages/alpha/src/orphan.ts` has no matching `packages/alpha/src/__tests__/orphan.test.ts`. Reported with rule `missing-test`.
- `build-artifacts`: `packages/alpha/src/leaked.js` is a JavaScript build artifact checked into `src/`. Reported with rule `build-artifact`.
- `folder-structure`: `packages/alpha/src/BadName/` violates the `{kebab-case}` directory rule (PascalCase, not kebab-case). Reported with rule `invalid-directory`.
