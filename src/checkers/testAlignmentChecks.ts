import { readdir } from 'fs/promises';
import { join } from 'node:path';
import type { CheckViolation } from '../types/structureTypes.js';

const CHECKER_NAME = 'test-alignment';
const TESTS_DIR_PREFIX = '__tests__/';

export function checkMisplacedIntegration(
  testPath: string,
  fullTestPath: string,
  pkgRel: string,
  targets: string[]
): CheckViolation | null {
  const inRootTests =
    testPath.startsWith(TESTS_DIR_PREFIX) && !testPath.slice(TESTS_DIR_PREFIX.length).includes('/');

  if (inRootTests || !pathMatchesTarget(fullTestPath, targets)) {
    return null;
  }

  const filename = testPath.split('/').pop() ?? '';
  return {
    checker: CHECKER_NAME,
    expected: `${pkgRel}/src/__tests__/${filename}`,
    file: fullTestPath,
    message: 'Integration tests must be in src/__tests__/',
    rule: 'misplaced-integration',
  };
}

interface CheckOrphanedTestOptions {
  rootSiblingDirs: Set<string>;
  rootSiblingFiles: Set<string>;
  srcDirPath: string;
  targets: string[];
}

export async function checkOrphanedTest(
  testPath: string,
  fullTestPath: string,
  options: CheckOrphanedTestOptions
): Promise<CheckViolation | null> {
  const { rootSiblingDirs, rootSiblingFiles, srcDirPath, targets } = options;
  const testBasename = testPath.split('/').pop() ?? '';
  const testName = testBasename.replace(/\.(test|spec)\.(ts|tsx)$/, '');
  const testDir = testPath.includes('/') ? testPath.slice(0, testPath.lastIndexOf('/')) : '';
  const parentOfTests = testDir === '__tests__' ? '' : testDir.replace(/\/__tests__$/, '');

  const hasMatch = await checkSiblingMatch(srcDirPath, parentOfTests, testName, {
    rootSiblingDirs,
    rootSiblingFiles,
  });

  if (hasMatch || !pathMatchesTarget(fullTestPath, targets)) {
    return null;
  }

  return {
    checker: CHECKER_NAME,
    file: fullTestPath,
    message: 'No matching source file or directory',
    rule: 'orphaned-test',
  };
}

interface CheckSiblingMatchOptions {
  rootSiblingDirs: Set<string>;
  rootSiblingFiles: Set<string>;
}

async function checkSiblingMatch(
  srcDirPath: string,
  parentOfTests: string,
  testName: string,
  options: CheckSiblingMatchOptions
): Promise<boolean> {
  const { rootSiblingDirs, rootSiblingFiles } = options;

  if (parentOfTests === '') {
    return rootSiblingFiles.has(testName) || rootSiblingDirs.has(testName);
  }

  const parentPath = join(srcDirPath, parentOfTests);
  try {
    const entries = await readdir(parentPath, { withFileTypes: true });
    const files = new Set(
      entries.filter((e) => e.isFile()).map((e) => e.name.replace(/\.(ts|tsx)$/, ''))
    );
    const dirs = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
    return files.has(testName) || dirs.has(testName);
  } catch {
    return false;
  }
}

export function pathMatchesTarget(violationPath: string, targets: string[]): boolean {
  if (targets.length === 0) {
    return true;
  }
  const normalized = violationPath.replace(/\\/g, '/');
  return targets.some((t) => {
    const targetNorm = t.replace(/\\/g, '/');
    return (
      normalized === targetNorm ||
      normalized.startsWith(targetNorm + '/') ||
      targetNorm.startsWith(normalized + '/')
    );
  });
}
