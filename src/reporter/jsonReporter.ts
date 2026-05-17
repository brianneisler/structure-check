import type { CheckResult } from '../types/structureTypes.js';

export interface JsonReport {
  results: CheckResult[];
  totalViolations: number;
  warnings: string[];
}

export function formatAsJson(
  results: CheckResult[],
  totalViolations: number,
  warnings: string[] = []
): string {
  const report: JsonReport = { results, totalViolations, warnings };
  return JSON.stringify(report, null, 2);
}
