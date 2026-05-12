# single-package fixture

A flat repo with no `packages/` directory. Exercises the "no packages discovered" path: `discoverPackages` returns an empty array, so the package-scoped checkers (test-alignment, build-artifacts, folder-structure) have nothing to check. The `node-version` checker still runs against the repo root.

Seeded violations: **none**. Running structure-check against this fixture must report 0 violations.
