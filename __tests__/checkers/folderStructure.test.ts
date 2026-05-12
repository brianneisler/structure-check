import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runFolderStructureChecker } from '../../src/checkers/folderStructure.js';
import type { StructureCheckConfig } from '../../src/types/structureTypes.js';
import { createFile, getTempDir, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const CHECKER = 'folder-structure';
const RULE_INVALID_DIR = 'invalid-directory';
const RULE_INVALID_FILE = 'invalid-file';
const KEBAB_CASE = '{kebab-case}';
const FOO_BAR = 'FooBar';
const ALPHA_SRC = 'packages/alpha/src';

const PACKAGES_SRC_RULE = {
  children: {
    directories: [KEBAB_CASE, '__tests__', '__mocks__'],
    files: ['*'],
  },
  match: 'packages/*/src',
  recursive: true,
};

const PACKAGES_RULE = {
  children: { directories: [KEBAB_CASE] },
  match: 'packages',
};

function repoRootOpt(): { repoRoot: string } {
  return { repoRoot: getTempDir() };
}

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

function makeConfig(rules: StructureCheckConfig['checkers'][string]): StructureCheckConfig {
  return {
    checkers: {
      [CHECKER]: rules,
    },
    workspaces: {},
  };
}

type CheckerEntry = NonNullable<StructureCheckConfig['checkers'][string]>;

function makeEnabledConfig(
  rules: CheckerEntry['rules'],
  extra?: Partial<CheckerEntry>
): StructureCheckConfig {
  return makeConfig({ enabled: true, rules: rules ?? [], ...extra });
}

async function runWithRules(rules: CheckerEntry['rules'], extra?: Partial<CheckerEntry>) {
  const config = makeEnabledConfig(rules, extra);
  return runFolderStructureChecker([], config, repoRootOpt());
}

function expectSingleViolation(
  result: Awaited<ReturnType<typeof runFolderStructureChecker>>,
  rule: string,
  expectedFile: string
) {
  const filtered = result.violations.filter((v) => v.rule === rule);
  expect(filtered).toHaveLength(1);
  expect(filtered[0].file).toContain(expectedFile);
}

describe('runFolderStructureChecker', () => {
  it('returns no violations when rules are empty', async () => {
    await createFile('packages/alpha/src/FooBar.ts');
    const result = await runWithRules([]);
    expect(result.violations).toHaveLength(0);
  });

  it('reports non-kebab-case directories in packages/*/src/', async () => {
    await createFile('packages/alpha/src/foo-bar/ok.ts');
    await createFile('packages/alpha/src/FooBar/bad.ts');
    const result = await runWithRules([PACKAGES_SRC_RULE]);
    expectSingleViolation(result, RULE_INVALID_DIR, FOO_BAR);
  });

  it('allows __tests__ and __mocks__ directories', async () => {
    await createFile(`${ALPHA_SRC}/__tests__/foo.test.ts`);
    await createFile(`${ALPHA_SRC}/__mocks__/bar.js`);
    const result = await runWithRules([PACKAGES_SRC_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('allows kebab-case directories', async () => {
    await createFile('packages/alpha/src/game-engine/index.ts');
    await createFile('packages/alpha/src/foo-bar-baz/helper.ts');
    const result = await runWithRules([PACKAGES_SRC_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('reports non-kebab-case package names under packages/', async () => {
    await createFile('packages/FooBar/src/index.ts');
    const result = await runWithRules([PACKAGES_RULE]);
    expectSingleViolation(result, RULE_INVALID_DIR, FOO_BAR);
  });

  it('applies recursive rules to nested directories', async () => {
    await createFile('packages/alpha/src/domain/InvalidName/foo.ts');
    const result = await runWithRules([PACKAGES_SRC_RULE]);
    expectSingleViolation(result, RULE_INVALID_DIR, 'InvalidName');
  });

  it('skips directories in ignorePatterns', async () => {
    await createFile('packages/alpha/src/node_modules/foo/index.js');
    const result = await runWithRules([PACKAGES_SRC_RULE], {
      ignorePatterns: ['node_modules'],
    });
    expect(result.violations).toHaveLength(0);
  });

  it('reports invalid files when rule constrains files', async () => {
    await createFile('packages/alpha/src/__tests__/foo.test.ts');
    await createFile('packages/alpha/src/__tests__/bar.ts');
    const result = await runWithRules([
      {
        children: { files: ['foo.test.ts'] },
        match: 'packages/*/src/__tests__',
      },
    ]);
    expectSingleViolation(result, RULE_INVALID_FILE, 'bar.ts');
  });

  it('allows any file when pattern is *', async () => {
    await createFile('packages/alpha/src/foo.ts');
    await createFile('packages/alpha/src/Bar.tsx');
    await createFile('packages/alpha/src/weird-name.test.ts');
    const result = await runWithRules([PACKAGES_SRC_RULE]);
    expect(result.violations).toHaveLength(0);
  });
});

const TESTS_FILE_RULE = {
  children: {
    directories: ['helpers'],
    files: ['*.test.ts', '*.test.tsx'],
  },
  match: 'packages/*/src/**/__tests__',
};

const TESTS_HELPERS_RULE = {
  children: { files: ['*.ts', '*.tsx'] },
  match: 'packages/*/src/**/__tests__/helpers',
};

describe('direct rules override recursive rules', () => {
  it('rejects non-test files in __tests__ even with recursive *', async () => {
    await createFile(`${ALPHA_SRC}/__tests__/foo.test.ts`);
    await createFile(`${ALPHA_SRC}/__tests__/bad-helper.ts`);
    const result = await runWithRules([PACKAGES_SRC_RULE, TESTS_FILE_RULE]);
    expectSingleViolation(result, RULE_INVALID_FILE, 'bad-helper.ts');
  });

  it('allows .test.ts and .test.tsx in __tests__', async () => {
    await createFile(`${ALPHA_SRC}/__tests__/foo.test.ts`);
    await createFile(`${ALPHA_SRC}/__tests__/Bar.test.tsx`);
    const result = await runWithRules([PACKAGES_SRC_RULE, TESTS_FILE_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('allows plain .ts/.tsx in __tests__/helpers', async () => {
    await createFile(`${ALPHA_SRC}/__tests__/helpers/setup.ts`);
    await createFile(`${ALPHA_SRC}/__tests__/helpers/Component.tsx`);
    const result = await runWithRules([PACKAGES_SRC_RULE, TESTS_FILE_RULE, TESTS_HELPERS_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('rejects non-helpers directories in __tests__', async () => {
    await createFile(`${ALPHA_SRC}/__tests__/utils/setup.ts`);
    const result = await runWithRules([PACKAGES_SRC_RULE, TESTS_FILE_RULE]);
    expectSingleViolation(result, RULE_INVALID_DIR, 'utils');
  });
});

const HOOKS_RULE = {
  children: {
    directories: ['use{PascalCase}', '__tests__'],
    files: ['use{PascalCase}.ts', 'use{PascalCase}.tsx'],
  },
  match: 'packages/app/src/hooks',
};

const PAGES_RULE = {
  children: {
    directories: ['{PascalCase}Page', '__tests__'],
    files: ['{PascalCase}Page.tsx'],
  },
  match: 'packages/app/src/pages',
};

const SERVICES_RULE = {
  children: {
    directories: ['__tests__'],
    files: ['{kebab-case}-service.ts'],
  },
  match: 'packages/app/src/services',
};

describe('composite pattern rules', () => {
  it('allows useFriends.ts in hooks', async () => {
    await createFile('packages/app/src/hooks/useFriends.ts');
    const result = await runWithRules([HOOKS_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('rejects use-friends.ts in hooks', async () => {
    await createFile('packages/app/src/hooks/use-friends.ts');
    const result = await runWithRules([HOOKS_RULE]);
    expectSingleViolation(result, RULE_INVALID_FILE, 'use-friends.ts');
  });

  it('rejects email-logic.ts in hooks', async () => {
    await createFile('packages/app/src/hooks/email-logic.ts');
    const result = await runWithRules([HOOKS_RULE]);
    expectSingleViolation(result, RULE_INVALID_FILE, 'email-logic.ts');
  });

  it('allows DocsPage.tsx in pages', async () => {
    await createFile('packages/app/src/pages/DocsPage.tsx');
    const result = await runWithRules([PAGES_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('rejects helpers.tsx in pages', async () => {
    await createFile('packages/app/src/pages/helpers.tsx');
    const result = await runWithRules([PAGES_RULE]);
    expectSingleViolation(result, RULE_INVALID_FILE, 'helpers.tsx');
  });

  it('allows auth-service.ts in services', async () => {
    await createFile('packages/app/src/services/auth-service.ts');
    const result = await runWithRules([SERVICES_RULE]);
    expect(result.violations).toHaveLength(0);
  });

  it('rejects api-client.ts in services', async () => {
    await createFile('packages/app/src/services/api-client.ts');
    const result = await runWithRules([SERVICES_RULE]);
    expectSingleViolation(result, RULE_INVALID_FILE, 'api-client.ts');
  });
});
