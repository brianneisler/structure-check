import { describe, expect, it, vi } from 'vitest';
import {
  checkMisplacedIntegration,
  checkOrphanedTest,
  pathMatchesTarget,
} from '../../src/checkers/testAlignmentChecks.js';

vi.mock('fs/promises', () => ({
  readdir: vi.fn(),
}));

const PKG_ENGINE = 'packages/engine';
const PKG_API = 'packages/api';
const ENGINE_SRC = `${PKG_ENGINE}/src`;
const RULE_MISPLACED = 'misplaced-integration';
const RULE_ORPHANED = 'orphaned-test';
const FAKE_SRC = '/fake/src';
const GAME_ENGINE_DIR = 'game-engine';
const NESTED_INTEGRATION = `${GAME_ENGINE_DIR}/__tests__/flow.integration.test.ts`;
const NONEXISTENT_TEST = '__tests__/nonexistent.test.ts';

describe('pathMatchesTarget', () => {
  const ENGINE_FOO = `${ENGINE_SRC}/foo.ts`;

  it('matches everything when targets is empty', () => {
    expect(pathMatchesTarget('any/path/file.ts', [])).toBe(true);
  });

  it('matches exact path', () => {
    expect(pathMatchesTarget(ENGINE_FOO, [ENGINE_FOO])).toBe(true);
  });

  it('matches when violation is under the target directory', () => {
    expect(
      pathMatchesTarget(`${ENGINE_SRC}/${GAME_ENGINE_DIR}/flow.ts`, [
        `${ENGINE_SRC}/${GAME_ENGINE_DIR}`,
      ])
    ).toBe(true);
  });

  it('matches when target is a child of the violation path', () => {
    expect(pathMatchesTarget(PKG_ENGINE, [`${ENGINE_SRC}/${GAME_ENGINE_DIR}/flow.ts`])).toBe(true);
  });

  it('rejects unrelated paths', () => {
    expect(pathMatchesTarget(`${PKG_API}/src/foo.ts`, [`${ENGINE_SRC}/bar.ts`])).toBe(false);
  });

  it('normalizes backslashes', () => {
    expect(pathMatchesTarget('packages\\engine\\src\\foo.ts', [ENGINE_FOO])).toBe(true);
  });
});

describe('checkMisplacedIntegration', () => {
  const ROOT_INTEGRATION = '__tests__/chess.integration.test.ts';
  const ROOT_FULL = `${ENGINE_SRC}/${ROOT_INTEGRATION}`;

  it('returns null for integration tests in root __tests__/', () => {
    const result = checkMisplacedIntegration(ROOT_INTEGRATION, ROOT_FULL, PKG_ENGINE, []);
    expect(result).toBeNull();
  });

  function expectMisplacedRule(integrationPath: string) {
    const result = checkMisplacedIntegration(
      integrationPath,
      `${ENGINE_SRC}/${integrationPath}`,
      PKG_ENGINE,
      []
    );
    expect(result).not.toBeNull();
    if (result == null) {
      throw new Error('expected non-null result');
    }
    expect(result.rule).toBe(RULE_MISPLACED);
    return result;
  }

  it('returns violation for integration tests in nested __tests__/', () => {
    const result = expectMisplacedRule(NESTED_INTEGRATION);
    expect(result.expected).toBe(`${ENGINE_SRC}/__tests__/flow.integration.test.ts`);
  });

  it('returns null when target filter excludes the path', () => {
    const result = checkMisplacedIntegration(
      NESTED_INTEGRATION,
      `${ENGINE_SRC}/${NESTED_INTEGRATION}`,
      PKG_ENGINE,
      [PKG_API]
    );
    expect(result).toBeNull();
  });

  it('handles deeply nested integration test correctly', () => {
    expectMisplacedRule('__tests__/sub/deep.integration.test.ts');
  });
});

describe('checkOrphanedTest', () => {
  it('returns null when test matches a root sibling file', async () => {
    const result = await checkOrphanedTest(
      '__tests__/board.test.ts',
      `${ENGINE_SRC}/__tests__/board.test.ts`,
      {
        rootSiblingDirs: new Set([GAME_ENGINE_DIR]),
        rootSiblingFiles: new Set(['board', 'zone', 'types']),
        srcDirPath: FAKE_SRC,
        targets: [],
      }
    );
    expect(result).toBeNull();
  });

  it('returns null when test matches a root sibling directory', async () => {
    const result = await checkOrphanedTest(
      `__tests__/${GAME_ENGINE_DIR}.test.ts`,
      `${ENGINE_SRC}/__tests__/${GAME_ENGINE_DIR}.test.ts`,
      {
        rootSiblingDirs: new Set([GAME_ENGINE_DIR, 'effect-executor']),
        rootSiblingFiles: new Set(['board']),
        srcDirPath: FAKE_SRC,
        targets: [],
      }
    );
    expect(result).toBeNull();
  });

  it('returns orphaned violation when no match found', async () => {
    const result = await checkOrphanedTest(NONEXISTENT_TEST, `${ENGINE_SRC}/${NONEXISTENT_TEST}`, {
      rootSiblingDirs: new Set([GAME_ENGINE_DIR]),
      rootSiblingFiles: new Set(['board']),
      srcDirPath: FAKE_SRC,
      targets: [],
    });
    expect(result).not.toBeNull();
    if (result == null) {
      return;
    }
    expect(result.rule).toBe(RULE_ORPHANED);
  });

  it('returns null when path does not match target filter', async () => {
    const result = await checkOrphanedTest(NONEXISTENT_TEST, `${ENGINE_SRC}/${NONEXISTENT_TEST}`, {
      rootSiblingDirs: new Set(),
      rootSiblingFiles: new Set(),
      srcDirPath: FAKE_SRC,
      targets: [PKG_API],
    });
    expect(result).toBeNull();
  });
});
