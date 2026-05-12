import { describe, expect, it } from 'vitest';
import { formatAsJson, type JsonReport } from '../../src/reporter/jsonReporter.js';
import type { CheckResult } from '../../src/types/structureTypes.js';

const SAMPLE_RESULT: CheckResult = {
  checker: 'test-alignment',
  violations: [
    {
      checker: 'test-alignment',
      expected: 'packages/alpha/src/__tests__/foo.test.ts',
      file: 'packages/alpha/src/foo.ts',
      message: 'Missing test file for source',
      rule: 'missing-test',
    },
  ],
};

describe('formatAsJson', () => {
  it('produces parseable JSON matching the JsonReport shape', () => {
    const out = formatAsJson([SAMPLE_RESULT], 1, []);
    const parsed = JSON.parse(out) as JsonReport;
    expect(parsed).toEqual({
      results: [SAMPLE_RESULT],
      totalViolations: 1,
      warnings: [],
    });
  });

  it('defaults warnings to an empty array when omitted', () => {
    const out = formatAsJson([SAMPLE_RESULT], 1);
    const parsed = JSON.parse(out) as JsonReport;
    expect(parsed.warnings).toEqual([]);
  });

  it('serializes warnings when supplied', () => {
    const out = formatAsJson([], 0, ['Unknown checker "bogus"']);
    const parsed = JSON.parse(out) as JsonReport;
    expect(parsed.warnings).toEqual(['Unknown checker "bogus"']);
    expect(parsed.results).toEqual([]);
    expect(parsed.totalViolations).toBe(0);
  });

  it('pretty-prints with 2-space indentation', () => {
    const out = formatAsJson([], 0, []);
    expect(out).toContain('\n  "results": []');
    expect(out).toContain('\n  "totalViolations": 0');
  });
});
