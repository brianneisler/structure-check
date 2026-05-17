import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runStructureCheck } from '../../src/core/runStructureCheck.js';
import type { StructureCheckConfig } from '../../src/types/structureTypes.js';
import { createFile, getTempDir, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const CHECKER_NAME = 'test-alignment';
const INDEX_TS_PATTERN = '**/index.ts';
const ALPHA_SRC_INDEX = 'packages/alpha/src/index.ts';
const ALPHA_SRC_FOO = 'packages/alpha/src/foo.ts';

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

describe('runStructureCheck', () => {
  const minimalConfig: StructureCheckConfig = {
    checkers: {
      [CHECKER_NAME]: {
        enabled: true,
        exemptDirectories: ['__tests__'],
        exemptPatterns: [INDEX_TS_PATTERN],
      },
      'node-version': { enabled: false },
    },
    workspaces: {},
  };

  it('filters packages by exact name', async () => {
    await createFile(ALPHA_SRC_FOO);
    await createFile('packages/beta/src/bar.ts');

    const { results, totalViolations } = await runStructureCheck(getTempDir(), {
      config: minimalConfig,
      package: 'alpha',
    });

    const files = results.flatMap((r) => r.violations).map((v) => v.file);
    expect(files.every((f) => f.startsWith('packages/alpha'))).toBe(true);
    expect(totalViolations).toBeGreaterThan(0);
  });

  it('returns warning for unknown checker name', async () => {
    await createFile(ALPHA_SRC_INDEX);

    const { warnings } = await runStructureCheck(getTempDir(), {
      checker: 'nonexistent',
      config: minimalConfig,
    });

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('Unknown checker');
    expect(warnings[0]).toContain(CHECKER_NAME);
  });

  it('skips disabled checkers', async () => {
    await createFile(ALPHA_SRC_FOO);

    const disabledConfig: StructureCheckConfig = {
      checkers: {
        'build-artifacts': {
          enabled: false,
          exemptPatterns: [],
        },
        [CHECKER_NAME]: {
          enabled: false,
          exemptDirectories: [],
          exemptPatterns: [],
        },
        'folder-structure': {
          enabled: false,
          rules: [],
        },
        'node-version': {
          enabled: false,
        },
      },
      workspaces: {},
    };

    const { results, totalViolations } = await runStructureCheck(getTempDir(), {
      config: disabledConfig,
    });

    expect(results).toHaveLength(0);
    expect(totalViolations).toBe(0);
  });

  it('returns zero violations when all source files have tests', async () => {
    await createFile(ALPHA_SRC_FOO);
    await createFile('packages/alpha/src/__tests__/foo.test.ts');

    const { totalViolations } = await runStructureCheck(getTempDir(), {
      config: minimalConfig,
    });

    expect(totalViolations).toBe(0);
  });
});
