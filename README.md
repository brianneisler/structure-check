# structure-check

[![npm version](https://img.shields.io/npm/v/structure-check.svg)](https://www.npmjs.com/package/structure-check)
[![CI](https://github.com/brianneisler/structure-check/actions/workflows/ci.yml/badge.svg)](https://github.com/brianneisler/structure-check/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Enforce directory structure, source-test alignment, build-artifact hygiene, and Node version alignment in TypeScript/JavaScript projects.

## What it checks

structure-check ships four checkers. All are configurable; any of them can be disabled.

- **test-alignment** — every source file under `src/` has a corresponding `__tests__/<name>.test.ts`. Flags missing tests, orphaned tests (tests with no matching source), and integration tests placed outside the package's root `src/__tests__/`.
- **build-artifacts** — no compiled output (`.js`, `.js.map`, `.d.ts`, `.d.ts.map`) lives inside `src/`.
- **folder-structure** — directories and files match per-path naming patterns (kebab-case, PascalCase, glob, composite patterns like `use{PascalCase}.ts`).
- **node-version** — `.nvmrc` and `package.json#engines.node` agree on a Node version.

## Quick start

```bash
# Run against the current directory
npx structure-check

# JSON output for AI integration / scripting
npx structure-check --format json

# Run a single checker
npx structure-check --checker folder-structure

# Restrict to one workspace package
npx structure-check --package engine
```

Exit code is `1` when violations are found (or an unknown checker is passed), `0` otherwise — drop it straight into CI.

## Installation

```bash
npm install --save-dev structure-check
```

Or use without installing:

```bash
npx structure-check
```

## CLI usage

| Option                  | Description                                               |
| ----------------------- | --------------------------------------------------------- |
| `-f, --format <format>` | Output: `console` (default) or `json`                     |
| `-r, --root <path>`     | Project root (default: `cwd`)                             |
| `--checker <name>`      | Run only one checker by name                              |
| `--package <name>`      | Restrict to a single workspace package (exact name match) |
| `-v, --verbose`         | Verbose output                                            |
| `-V, --version`         | Print version                                             |
| `-h, --help`            | Show help                                                 |

Available checker names: `test-alignment`, `build-artifacts`, `folder-structure`, `node-version`.

## Configuration

structure-check looks for a config in this order:

1. `structure.config.ts` (dynamic import; can export the config as `default`)
2. `structure.config.json`
3. Built-in defaults

Example `structure.config.json`:

```json
{
  "rootDirs": ["scripts"],
  "checkers": {
    "test-alignment": {
      "enabled": true,
      "exemptPatterns": ["**/index.ts", "**/types.ts", "**/*.d.ts"],
      "exemptDirectories": ["__tests__", "__mocks__", "config", "constants"]
    },
    "build-artifacts": {
      "enabled": true,
      "exemptPatterns": ["editor/codemirror/parser.js"]
    },
    "folder-structure": {
      "enabled": true,
      "ignorePatterns": ["node_modules", "dist", "coverage", ".git"],
      "rules": [
        {
          "match": "packages",
          "children": { "directories": ["{kebab-case}"] }
        },
        {
          "match": "packages/*/src",
          "recursive": true,
          "children": {
            "directories": ["{kebab-case}", "__tests__", "__mocks__"],
            "files": ["*"]
          }
        },
        {
          "match": "packages/app/src/hooks",
          "children": {
            "directories": ["use{PascalCase}", "__tests__"],
            "files": ["use{PascalCase}.ts", "use{PascalCase}.tsx"]
          }
        }
      ]
    },
    "node-version": { "enabled": true }
  },
  "workspaces": {
    "packages/e2e": {
      "test-alignment": { "exemptPatterns": ["**/*.ts"] }
    }
  }
}
```

### `rootDirs`

By default, structure-check treats every subdirectory of `packages/` with a `src/` folder as a package. Add directory names to `rootDirs` (e.g. `["scripts"]`) to include additional top-level directories.

### Folder-structure patterns

Per rule, you can use any combination of:

- `*` — any file/directory
- `*.ts`, `use*.tsx` — globs (via minimatch)
- `{kebab-case}`, `{PascalCase}`, `{camelCase}` — named case patterns
- Composite patterns like `use{PascalCase}.ts`, `{PascalCase}Page`, `{kebab-case}-service.ts`
- Literal names (`__tests__`, `index.ts`)

Rules can also set `"recursive": true` so the same constraints apply to every descendant of the matched directory. A non-recursive rule whose `match` is more specific than a recursive rule wins for that path.

## Programmatic API

```typescript
import { runStructureCheck, loadConfig } from 'structure-check';

const config = await loadConfig(process.cwd());
const { results, totalViolations, warnings } = await runStructureCheck(process.cwd(), {
  config,
});

if (totalViolations > 0) {
  for (const result of results) {
    for (const v of result.violations) {
      console.log(`[${v.checker}] ${v.rule}: ${v.file}`);
    }
  }
}
```

## CI integration

### GitHub Actions

```yaml
- name: Validate project structure
  run: npx structure-check
```

### Pre-commit / pre-push

```bash
npx structure-check
```

## Requirements

- Node.js >= 20
- A TypeScript/JavaScript project with a `packages/*/src/` layout (or use `rootDirs` to include other top-level source directories).

## License

MIT
