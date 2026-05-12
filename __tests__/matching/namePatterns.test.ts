import { describe, expect, it } from 'vitest';
import { matchesAnyPattern, matchesNamePattern } from '../../src/matching/namePatterns.js';

const KEBAB_CASE = '{kebab-case}';
const PASCAL_CASE = '{PascalCase}';
const CAMEL_CASE = '{camelCase}';
const FOR_FILE = { forFile: true };
const GLOB_TEST_TSX = '*.test.tsx';
const GLOB_TEST_D_TS = '*.test-d.ts';
const GLOB_INTEGRATION = '*.integration.test.ts';
const FOO_TEST_TSX = 'foo.test.tsx';
const PATTERN_AGAINST = 'pattern %s against %s → %s';

describe('matchesNamePattern', () => {
  describe('wildcard (*)', () => {
    it('matches any directory name', () => {
      expect(matchesNamePattern('*', 'foo')).toBe(true);
      expect(matchesNamePattern('*', 'foo-bar')).toBe(true);
      expect(matchesNamePattern('*', 'FooBar')).toBe(true);
      expect(matchesNamePattern('*', '__tests__')).toBe(true);
    });

    it('matches any file name', () => {
      expect(matchesNamePattern('*', 'foo.ts', FOR_FILE)).toBe(true);
      expect(matchesNamePattern('*', FOO_TEST_TSX, FOR_FILE)).toBe(true);
    });
  });

  describe(KEBAB_CASE, () => {
    it('matches valid kebab-case directory names', () => {
      expect(matchesNamePattern(KEBAB_CASE, 'foo')).toBe(true);
      expect(matchesNamePattern(KEBAB_CASE, 'foo-bar')).toBe(true);
      expect(matchesNamePattern(KEBAB_CASE, 'foo-bar-baz')).toBe(true);
      expect(matchesNamePattern(KEBAB_CASE, 'a1')).toBe(true);
    });

    it('rejects invalid kebab-case directory names', () => {
      expect(matchesNamePattern(KEBAB_CASE, 'FooBar')).toBe(false);
      expect(matchesNamePattern(KEBAB_CASE, 'foo_bar')).toBe(false);
      expect(matchesNamePattern(KEBAB_CASE, 'fooBar')).toBe(false);
      expect(matchesNamePattern(KEBAB_CASE, '')).toBe(false);
    });

    it.each([['foo-bar.test.ts'], ['game-engine.ts']])('matches file stem %s', (stem) => {
      expect(matchesNamePattern(KEBAB_CASE, stem, FOR_FILE)).toBe(true);
    });
  });

  describe(PASCAL_CASE, () => {
    it('matches valid PascalCase names', () => {
      expect(matchesNamePattern(PASCAL_CASE, 'Foo')).toBe(true);
      expect(matchesNamePattern(PASCAL_CASE, 'FooBar')).toBe(true);
      expect(matchesNamePattern(PASCAL_CASE, 'GameBoard')).toBe(true);
    });

    it('rejects invalid PascalCase names', () => {
      expect(matchesNamePattern(PASCAL_CASE, 'fooBar')).toBe(false);
      expect(matchesNamePattern(PASCAL_CASE, 'foo-bar')).toBe(false);
    });

    it('matches file stems for files', () => {
      expect(matchesNamePattern(PASCAL_CASE, 'GameBoard.tsx', FOR_FILE)).toBe(true);
    });
  });

  describe(CAMEL_CASE, () => {
    it('matches valid camelCase names', () => {
      expect(matchesNamePattern(CAMEL_CASE, 'foo')).toBe(true);
      expect(matchesNamePattern(CAMEL_CASE, 'fooBar')).toBe(true);
    });

    it('rejects invalid camelCase names', () => {
      expect(matchesNamePattern(CAMEL_CASE, 'FooBar')).toBe(false);
      expect(matchesNamePattern(CAMEL_CASE, 'foo-bar')).toBe(false);
    });
  });

  describe('glob patterns', () => {
    it.each([
      ['*.test.ts', 'foo.test.ts', true],
      ['*.test.ts', 'bar-baz.test.ts', true],
      ['*.test.ts', 'foo.ts', false],
      ['*.test.ts', FOO_TEST_TSX, false],
      [GLOB_TEST_TSX, 'FooBar.test.tsx', true],
      [GLOB_TEST_TSX, 'FooBar.test.ts', false],
      [GLOB_TEST_D_TS, 'types.test-d.ts', true],
      [GLOB_INTEGRATION, 'chess.integration.test.ts', true],
      [GLOB_INTEGRATION, 'chess.test.ts', false],
      ['*.ts', 'helpers.ts', true],
      ['*.ts', 'helpers.tsx', false],
      ['*.tsx', 'Component.tsx', true],
    ])(PATTERN_AGAINST, (pattern, name, expected) => {
      expect(matchesNamePattern(pattern as string, name as string)).toBe(expected as boolean);
    });
  });

  describe('composite patterns', () => {
    const USE_PASCAL = 'use{PascalCase}';
    const PASCAL_PAGE = '{PascalCase}Page';
    const PASCAL_PAGE_TSX = '{PascalCase}Page.tsx';
    const PASCAL_PROVIDER_TSX = '{PascalCase}Provider.tsx';
    const KEBAB_SERVICE_TS = '{kebab-case}-service.ts';
    const KEBAB_WORKER_TS = '{kebab-case}-worker.ts';

    it.each([
      [USE_PASCAL, 'useFriends', true],
      [USE_PASCAL, 'use-friends', false],
      [USE_PASCAL, 'types', false],
      [PASCAL_PAGE, 'FriendsPage', true],
      [PASCAL_PAGE, 'friends-page', false],
      [`${USE_PASCAL}.ts`, 'useAuth.ts', true],
      [`${USE_PASCAL}.ts`, 'use-auth.ts', false],
      [`${USE_PASCAL}.ts`, 'useAuth.tsx', false],
      [PASCAL_PAGE_TSX, 'DocsPage.tsx', true],
      [PASCAL_PAGE_TSX, 'docs-page.tsx', false],
      [PASCAL_PROVIDER_TSX, 'AuthProvider.tsx', true],
      [KEBAB_SERVICE_TS, 'auth-service.ts', true],
      [KEBAB_SERVICE_TS, 'api-client.ts', false],
      [KEBAB_WORKER_TS, 'websocket-shared-worker.ts', true],
    ])(PATTERN_AGAINST, (pattern, name, expected) => {
      expect(matchesNamePattern(pattern as string, name as string)).toBe(expected as boolean);
    });
  });

  describe('literal', () => {
    it('matches exact directory names', () => {
      expect(matchesNamePattern('__tests__', '__tests__')).toBe(true);
      expect(matchesNamePattern('__mocks__', '__mocks__')).toBe(true);
      expect(matchesNamePattern('src', 'src')).toBe(true);
    });

    it('rejects non-matching directory names', () => {
      expect(matchesNamePattern('__tests__', '__test__')).toBe(false);
    });

    it('matches exact file names for files', () => {
      expect(matchesNamePattern('index.ts', 'index.ts', FOR_FILE)).toBe(true);
    });
  });
});

describe('matchesAnyPattern', () => {
  it('returns true when any pattern matches', () => {
    expect(matchesAnyPattern([KEBAB_CASE, '__tests__'], 'foo-bar')).toBe(true);
    expect(matchesAnyPattern([KEBAB_CASE, '__tests__'], '__tests__')).toBe(true);
  });

  it('returns false when no pattern matches', () => {
    expect(matchesAnyPattern([KEBAB_CASE, '__mocks__'], 'FooBar')).toBe(false);
  });
});
