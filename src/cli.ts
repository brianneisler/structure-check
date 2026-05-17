/**
 * structure-check CLI
 * Enforce directory structure, source-test alignment, build-artifact hygiene,
 * and Node version alignment in TypeScript/JavaScript projects.
 */

import { createRequire } from 'module';
import { Command } from 'commander';
import { loadConfig } from './core/loadConfig.js';
import { runStructureCheck } from './core/runStructureCheck.js';
import {
  formatViolations,
  printHeader,
  printSuccess,
  printSummary,
} from './reporter/consoleReporter.js';
import { formatAsJson } from './reporter/jsonReporter.js';

const require = createRequire(import.meta.url);
const { version } = require('../package.json') as { version: string };

const program = new Command();

program
  .name('structure-check')
  .description(
    'Enforce directory structure, source-test alignment, build-artifact hygiene, and Node version alignment'
  )
  .version(version)
  .option('-f, --format <format>', 'Output format: console (default) or json', 'console')
  .option('-r, --root <path>', 'Project root (default: cwd)', process.cwd())
  .option('--checker <name>', 'Run only the specified checker')
  .option('--package <name>', 'Restrict to a single workspace package (exact name match)')
  .option('-v, --verbose', 'Verbose output');

program.parse();

interface CliOptions {
  format?: string;
  root?: string;
  checker?: string;
  package?: string;
  verbose?: boolean;
}

async function main(): Promise<void> {
  const opts = program.opts<CliOptions>();
  const root = opts.root || process.cwd();
  const format = opts.format || 'console';

  if (opts.verbose) {
    console.log('[STRUCTURE] Root:', root);
    if (opts.checker) {
      console.log('[STRUCTURE] Checker:', opts.checker);
    }
    if (opts.package) {
      console.log('[STRUCTURE] Package:', opts.package);
    }
  }

  try {
    const config = await loadConfig(root);
    const { results, totalViolations, warnings } = await runStructureCheck(root, {
      checker: opts.checker,
      config,
      package: opts.package,
    });

    const hasUnknownChecker = warnings.some((w) => w.startsWith('Unknown checker'));

    if (format === 'json') {
      console.log(formatAsJson(results, totalViolations, warnings));
    } else {
      printHeader();
      for (const w of warnings) {
        console.log(`⚠️  ${w}`);
      }
      if (totalViolations > 0) {
        formatViolations(results);
        printSummary(results, totalViolations);
      } else if (hasUnknownChecker) {
        // Don't print PASSED — we have a warning that causes a non-zero exit.
      } else {
        printSuccess();
      }
    }

    if (totalViolations > 0 || hasUnknownChecker) {
      process.exit(1);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[STRUCTURE] Fatal error:', errorMessage);
    process.exit(1);
  }
}

void main();
