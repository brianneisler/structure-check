import chalk from 'chalk';
import type { CheckResult } from '../types/structureTypes.js';

const RULE_LABELS: Record<string, string> = {
  'build-artifact': 'BUILD ARTIFACT',
  'invalid-directory': 'INVALID DIRECTORY',
  'invalid-file': 'INVALID FILE',
  'misplaced-integration': 'MISPLACED INTEGRATION',
  'missing-test': 'MISSING TEST',
  'node-version-alignment': 'NODE VERSION',
  'orphaned-test': 'ORPHANED TEST',
};

const CHECKER_TITLES: Record<string, string> = {
  'build-artifacts': 'Build artifacts in src/ directories',
  'folder-structure': 'Directory and file naming in folder structure',
  'node-version': '.nvmrc and package.json engines.node alignment',
  'test-alignment': 'Source-to-test file alignment',
};

interface ViolationEntry {
  expected?: string;
  file: string;
  message: string;
  rule: string;
}

function groupByPackage(violations: ViolationEntry[]): Map<string, ViolationEntry[]> {
  const byPackage = new Map<string, ViolationEntry[]>();
  for (const v of violations) {
    const parts = v.file.split('/');
    const pkg = parts[0] === 'packages' ? parts.slice(0, 2).join('/') : parts[0];
    if (!byPackage.has(pkg)) {
      byPackage.set(pkg, []);
    }
    const group = byPackage.get(pkg);
    if (group) {
      group.push(v);
    }
  }
  return byPackage;
}

function printCheckerViolations(checker: string, violations: ViolationEntry[]): void {
  if (violations.length === 0) {
    return;
  }

  const checkerTitle = CHECKER_TITLES[checker] ?? checker;
  console.log('');
  console.log(chalk.bold(`[${checker}] ${checkerTitle}`));
  console.log(chalk.dim('-----------------------------------------------'));
  console.log('');

  const byPackage = groupByPackage(violations);
  for (const [pkg, vios] of byPackage) {
    console.log(chalk.cyan(`${pkg}:`));
    for (const v of vios) {
      const ruleLabel = RULE_LABELS[v.rule] ?? v.rule.toUpperCase();
      console.log(`  ${chalk.red(ruleLabel)}: ${v.file}`);
      if (v.expected) {
        console.log(`    ${chalk.dim('Expected:')} ${v.expected}`);
      }
      if (v.message && v.rule === 'node-version-alignment') {
        console.log(`    ${chalk.dim(v.message)}`);
      }
    }
    console.log('');
  }
}

export function formatViolations(results: CheckResult[]): void {
  for (const { checker, violations } of results) {
    printCheckerViolations(checker, violations);
  }
}

function countByRule(results: { violations: ViolationEntry[] }[], rule: string): number {
  return results.flatMap((r) => r.violations).filter((v) => v.rule === rule).length;
}

export function printSummary(results: CheckResult[], totalViolations: number): void {
  const missing = countByRule(results, 'missing-test');
  const orphaned = countByRule(results, 'orphaned-test');
  const misplaced = countByRule(results, 'misplaced-integration');
  const artifacts = countByRule(results, 'build-artifact');
  const invalidDir = countByRule(results, 'invalid-directory');
  const invalidFile = countByRule(results, 'invalid-file');
  const nodeVersion = countByRule(results, 'node-version-alignment');

  console.log(
    `Summary: ${missing} missing tests, ${orphaned} orphaned tests, ` +
      `${misplaced} misplaced integration tests, ${artifacts} build artifacts, ` +
      `${invalidDir} invalid directories, ${invalidFile} invalid files, ` +
      `${nodeVersion} node-version issues`
  );
  console.log(chalk.bold(`Total: ${totalViolations} violations`));
  console.log('');
  console.log('How to fix:');
  console.log('  1. Create test files for source files listed as MISSING TEST');
  console.log('  2. Rename orphaned tests to *.integration.test.ts or match to a source file');
  console.log('  3. Move misplaced integration tests to src/__tests__/');
  console.log('  4. Delete BUILD ARTIFACT files (.js, .js.map, .d.ts.map) from src/');
  console.log('  5. Rename INVALID DIRECTORY / INVALID FILE to match allowed patterns');
  console.log('  6. Align .nvmrc and package.json#engines.node');
  console.log('  7. Re-run structure-check to verify fixes');
  console.log('');
  console.log(chalk.red.bold('❌ STRUCTURE CHECK FAILED'));
}

export function printSuccess(): void {
  console.log('');
  console.log(chalk.green.bold('✅ STRUCTURE CHECK PASSED'));
}

export function printHeader(): void {
  console.log(chalk.bold('Structure Check'));
  console.log(chalk.dim('========================'));
  console.log('Checking project structure...');
  console.log('');
}
