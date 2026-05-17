import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runTestAlignmentChecker } from '../../src/checkers/testAlignment.js';
import type { StructureCheckConfig } from '../../src/types/structureTypes.js';
import { createFile, makePkg, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const RULE_MISSING = 'missing-test';
const RULE_ORPHANED = 'orphaned-test';
const RULE_MISPLACED = 'misplaced-integration';

const DEFAULT_CONFIG: StructureCheckConfig = {
  checkers: {
    'test-alignment': {
      enabled: true,
      exemptDirectories: ['__tests__', '__mocks__'],
      exemptPatterns: ['**/index.ts', '**/types.ts'],
    },
  },
  workspaces: {},
};

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

const MYLIB = 'mylib';
const MYLIB_SRC_PREFIX = `packages/${MYLIB}/src`;

function runMylibChecker() {
  return runTestAlignmentChecker([makePkg(MYLIB)], DEFAULT_CONFIG);
}

describe('runTestAlignmentChecker', () => {
  it('reports missing tests for source files without tests', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/foo.ts`);

    const result = await runMylibChecker();

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].rule).toBe(RULE_MISSING);
    expect(result.violations[0].file).toBe(`${MYLIB_SRC_PREFIX}/foo.ts`);
    expect(result.violations[0].expected).toBe(`${MYLIB_SRC_PREFIX}/__tests__/foo.test.ts`);
  });

  it('does not report when test exists', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/foo.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/__tests__/foo.test.ts`);

    const result = await runMylibChecker();

    const missing = result.violations.filter((v) => v.rule === RULE_MISSING);
    expect(missing).toHaveLength(0);
  });

  it('exempts index.ts files', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/index.ts`);

    const result = await runMylibChecker();

    expect(result.violations).toHaveLength(0);
  });

  it('exempts types.ts files', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/types.ts`);

    const result = await runMylibChecker();

    expect(result.violations).toHaveLength(0);
  });

  it('detects orphaned tests with no matching source', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/foo.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/__tests__/foo.test.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/__tests__/nonexistent.test.ts`);

    const result = await runMylibChecker();

    const orphans = result.violations.filter((v) => v.rule === RULE_ORPHANED);
    expect(orphans).toHaveLength(1);
    expect(orphans[0].file).toBe(`${MYLIB_SRC_PREFIX}/__tests__/nonexistent.test.ts`);
  });

  it('does not flag orphan when test matches a directory', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/game-engine/index.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/__tests__/game-engine.test.ts`);

    const result = await runMylibChecker();

    const orphans = result.violations.filter((v) => v.rule === RULE_ORPHANED);
    expect(orphans).toHaveLength(0);
  });

  it('detects misplaced integration tests in nested directories', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/domain/__tests__/flow.integration.test.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/domain/flow.ts`);

    const result = await runMylibChecker();

    const misplaced = result.violations.filter((v) => v.rule === RULE_MISPLACED);
    expect(misplaced).toHaveLength(1);
    expect(misplaced[0].expected).toBe(`${MYLIB_SRC_PREFIX}/__tests__/flow.integration.test.ts`);
  });

  it('does not flag integration tests in root __tests__/', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/__tests__/chess.integration.test.ts`);

    const result = await runMylibChecker();

    const misplaced = result.violations.filter((v) => v.rule === RULE_MISPLACED);
    expect(misplaced).toHaveLength(0);
  });
});

describe('runTestAlignmentChecker config and scoping', () => {
  it('skips packages marked with skip in config', async () => {
    await createFile('packages/infra/src/foo.ts');

    const config: StructureCheckConfig = {
      ...DEFAULT_CONFIG,
      workspaces: { 'packages/infra': { skip: true } },
    };
    const result = await runTestAlignmentChecker([makePkg('infra')], config);

    expect(result.violations).toHaveLength(0);
  });

  it('scopes results by target path', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/foo.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/bar.ts`);

    const result = await runTestAlignmentChecker([makePkg(MYLIB)], DEFAULT_CONFIG, {
      targets: [`${MYLIB_SRC_PREFIX}/foo.ts`],
    });

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].file).toBe(`${MYLIB_SRC_PREFIX}/foo.ts`);
  });

  it('handles nested source with corresponding nested test', async () => {
    await createFile(`${MYLIB_SRC_PREFIX}/domain/helper.ts`);
    await createFile(`${MYLIB_SRC_PREFIX}/domain/__tests__/helper.test.ts`);

    const result = await runMylibChecker();

    const missing = result.violations.filter((v) => v.rule === RULE_MISSING);
    expect(missing).toHaveLength(0);
  });
});
