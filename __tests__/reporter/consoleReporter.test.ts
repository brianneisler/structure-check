import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatViolations, printSummary } from '../../src/reporter/consoleReporter.js';

const RULE_MISSING_TEST = 'missing-test';
const RULE_ORPHANED_TEST = 'orphaned-test';
const CHECKER_TEST_ALIGNMENT = 'test-alignment';
const CHECKER_FOLDER_STRUCTURE = 'folder-structure';

let logSpy: ReturnType<typeof vi.spyOn>;
let logged: string[];

beforeEach(() => {
  logged = [];
  logSpy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logged.push(args.map((a) => String(a)).join(' '));
  });
});

afterEach(() => {
  logSpy.mockRestore();
});

function strip(s: string): string {
  // Strip ANSI color codes for assertion purposes.
  // eslint-disable-next-line no-control-regex
  return s.replace(/\[\d+(;\d+)*m/g, '');
}

function loggedLines(): string[] {
  return logged.map(strip);
}

describe('formatViolations', () => {
  it('produces no output when violations array is empty', () => {
    formatViolations([]);
    expect(logged).toEqual([]);
  });

  it('produces no output when all checkers have empty violations', () => {
    formatViolations([
      { checker: CHECKER_TEST_ALIGNMENT, violations: [] },
      { checker: CHECKER_FOLDER_STRUCTURE, violations: [] },
    ]);
    expect(logged).toEqual([]);
  });

  it('writes a header and a violation line for each checker with violations', () => {
    formatViolations([
      {
        checker: CHECKER_TEST_ALIGNMENT,
        violations: [
          {
            checker: CHECKER_TEST_ALIGNMENT,
            file: 'packages/foo/src/bar.ts',
            message: 'Missing test',
            rule: RULE_MISSING_TEST,
          },
        ],
      },
    ]);

    const lines = loggedLines();
    expect(lines).toContain('[test-alignment] Source-to-test file alignment');
    expect(lines).toContain('packages/foo:');
    expect(lines.some((l) => l.includes('MISSING TEST: packages/foo/src/bar.ts'))).toBe(true);
  });

  it('groups violations by package', () => {
    formatViolations([
      {
        checker: CHECKER_TEST_ALIGNMENT,
        violations: [
          {
            checker: CHECKER_TEST_ALIGNMENT,
            file: 'packages/alpha/src/a.ts',
            message: 'x',
            rule: RULE_MISSING_TEST,
          },
          {
            checker: CHECKER_TEST_ALIGNMENT,
            file: 'packages/alpha/src/b.ts',
            message: 'y',
            rule: RULE_ORPHANED_TEST,
          },
          {
            checker: CHECKER_TEST_ALIGNMENT,
            file: 'packages/beta/src/c.ts',
            message: 'z',
            rule: RULE_MISSING_TEST,
          },
        ],
      },
    ]);

    const lines = loggedLines();
    expect(lines).toContain('packages/alpha:');
    expect(lines).toContain('packages/beta:');
    expect(lines.some((l) => l.includes('MISSING TEST: packages/alpha/src/a.ts'))).toBe(true);
    expect(lines.some((l) => l.includes('ORPHANED TEST: packages/alpha/src/b.ts'))).toBe(true);
    expect(lines.some((l) => l.includes('MISSING TEST: packages/beta/src/c.ts'))).toBe(true);
  });

  it('includes expected value when present', () => {
    formatViolations([
      {
        checker: CHECKER_FOLDER_STRUCTURE,
        violations: [
          {
            checker: CHECKER_FOLDER_STRUCTURE,
            expected: 'kebab-case.ts',
            file: 'packages/foo/bad-name.ts',
            message: 'Invalid',
            rule: 'invalid-file',
          },
        ],
      },
    ]);

    const lines = loggedLines();
    expect(lines.some((l) => l.includes('Expected: kebab-case.ts'))).toBe(true);
  });
});

describe('printSummary', () => {
  it('prints rule counts and total violations', () => {
    const results = [
      {
        checker: CHECKER_TEST_ALIGNMENT,
        violations: [
          { checker: CHECKER_TEST_ALIGNMENT, file: 'a', message: 'x', rule: RULE_MISSING_TEST },
          { checker: CHECKER_TEST_ALIGNMENT, file: 'b', message: 'y', rule: RULE_MISSING_TEST },
          { checker: CHECKER_TEST_ALIGNMENT, file: 'c', message: 'z', rule: RULE_ORPHANED_TEST },
        ],
      },
    ];

    printSummary(results, 3);

    const lines = loggedLines();
    expect(
      lines.some(
        (l) =>
          l.startsWith('Summary:') &&
          l.includes('2 missing tests') &&
          l.includes('1 orphaned tests')
      )
    ).toBe(true);
    expect(lines.some((l) => l.includes('Total: 3 violations'))).toBe(true);
    expect(lines.some((l) => l.includes('STRUCTURE CHECK FAILED'))).toBe(true);
  });
});
