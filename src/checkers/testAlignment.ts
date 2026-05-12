import { readdir } from 'fs/promises';
import { join } from 'node:path';
import { collectSourceFiles, collectTestFiles } from './fileCollectors.js';
import { matchesAny } from '../matching/globMatch.js';
import {
  checkMisplacedIntegration,
  checkOrphanedTest,
  pathMatchesTarget,
} from './testAlignmentChecks.js';
import type {
  CheckResult,
  CheckViolation,
  PackageInfo,
  StructureCheckConfig,
} from '../types/structureTypes.js';

const CHECKER_NAME = 'test-alignment';
const TESTS_DIR_PREFIX = '__tests__/';

function getCheckerConfig(config: StructureCheckConfig, packageRelativePath: string) {
  const checker = config.checkers[CHECKER_NAME];
  const workspace = config.workspaces?.[packageRelativePath];
  const exemptPatterns = [
    ...(checker?.exemptPatterns ?? []),
    ...((workspace?.[CHECKER_NAME] as undefined | { exemptPatterns?: string[] })?.exemptPatterns ??
      []),
  ];
  const exemptDirectories = checker?.exemptDirectories ?? [];
  return { exemptDirectories, exemptPatterns };
}

function isExempt(
  relativePath: string,
  exemptPatterns: string[],
  exemptDirectories: string[]
): boolean {
  const normalized = relativePath.replace(/\\/g, '/');
  if (matchesAny(normalized, exemptPatterns)) {
    return true;
  }
  const segments = normalized.split('/');
  for (const dir of exemptDirectories) {
    if (segments.includes(dir)) {
      return true;
    }
  }
  return false;
}

function getExpectedTestPath(sourcePath: string): string {
  const lastSlash = sourcePath.lastIndexOf('/');
  const dir = lastSlash === -1 ? '' : sourcePath.slice(0, lastSlash);
  const basename = lastSlash === -1 ? sourcePath : sourcePath.slice(lastSlash + 1);
  const base = basename.replace(/\.(ts|tsx)$/, '');
  const ext = basename.endsWith('.tsx') ? '.test.tsx' : '.test.ts';
  if (dir === '') {
    return `${TESTS_DIR_PREFIX}${base}${ext}`;
  }
  return `${dir}/${TESTS_DIR_PREFIX}${base}${ext}`;
}

interface FindMissingTestsOptions {
  exemptDirectories: string[];
  exemptPatterns: string[];
  pkgRel: string;
  targets: string[];
}

function findMissingTests(
  sourceFiles: string[],
  existingTests: Set<string>,
  options: FindMissingTestsOptions
): CheckViolation[] {
  const { exemptDirectories, exemptPatterns, pkgRel, targets } = options;
  const violations: CheckViolation[] = [];

  for (const src of sourceFiles) {
    if (isExempt(src, exemptPatterns, exemptDirectories)) {
      continue;
    }

    const fullSrcPath = `${pkgRel}/src/${src}`;
    const expectedTest = getExpectedTestPath(src);
    const fullTestPath = `${pkgRel}/src/${expectedTest}`;

    if (!existingTests.has(fullTestPath) && pathMatchesTarget(fullSrcPath, targets)) {
      violations.push({
        checker: CHECKER_NAME,
        expected: fullTestPath,
        file: fullSrcPath,
        message: 'Missing test file for source',
        rule: 'missing-test',
      });
    }
  }

  return violations;
}

interface CheckTestFileOptions {
  rootSiblingDirs: Set<string>;
  rootSiblingFiles: Set<string>;
  srcDir: string;
  targets: string[];
}

async function checkTestFile(
  test: { isIntegration: boolean; path: string },
  pkgRel: string,
  options: CheckTestFileOptions
): Promise<CheckViolation | null> {
  const { rootSiblingDirs, rootSiblingFiles, srcDir, targets } = options;
  const fullTestPath = `${pkgRel}/src/${test.path}`;

  if (test.isIntegration) {
    return checkMisplacedIntegration(test.path, fullTestPath, pkgRel, targets);
  }

  return checkOrphanedTest(test.path, fullTestPath, {
    rootSiblingDirs,
    rootSiblingFiles,
    srcDirPath: srcDir,
    targets,
  });
}

async function checkPackage(
  pkg: PackageInfo,
  config: StructureCheckConfig,
  targets: string[]
): Promise<CheckViolation[]> {
  const workspaceKey = pkg.relativePath.replace(/\\/g, '/');
  const workspaceConfig = config.workspaces?.[workspaceKey];
  if (workspaceConfig?.skip) {
    return [];
  }

  const srcDir = join(pkg.path, 'src');
  const { exemptDirectories, exemptPatterns } = getCheckerConfig(config, workspaceKey);

  const sourceFiles: string[] = [];
  await collectSourceFiles(srcDir, srcDir, sourceFiles);

  const testFiles: { isIntegration: boolean; path: string }[] = [];
  await collectTestFiles(srcDir, srcDir, testFiles);

  const pkgRel = pkg.relativePath.replace(/\\/g, '/');
  const existingTests = new Set(testFiles.map((t) => `${pkgRel}/src/${t.path}`));

  const violations = findMissingTests(sourceFiles, existingTests, {
    exemptDirectories,
    exemptPatterns,
    pkgRel,
    targets,
  });

  const srcEntries = await readdir(srcDir, { withFileTypes: true });
  const rootSiblingFiles = new Set(
    srcEntries.filter((e) => e.isFile()).map((e) => e.name.replace(/\.(ts|tsx)$/, ''))
  );
  const rootSiblingDirs = new Set(srcEntries.filter((e) => e.isDirectory()).map((e) => e.name));

  for (const test of testFiles) {
    const v = await checkTestFile(test, pkgRel, {
      rootSiblingDirs,
      rootSiblingFiles,
      srcDir,
      targets,
    });
    if (v) {
      violations.push(v);
    }
  }

  return violations;
}

export async function runTestAlignmentChecker(
  packages: PackageInfo[],
  config: StructureCheckConfig,
  options?: { targets?: string[] }
): Promise<CheckResult> {
  const targets = options?.targets ?? [];
  const violations: CheckViolation[] = [];

  for (const pkg of packages) {
    const pkgViolations = await checkPackage(pkg, config, targets);
    violations.push(...pkgViolations);
  }

  return { checker: CHECKER_NAME, violations };
}
