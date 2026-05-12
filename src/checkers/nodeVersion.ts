import { checkNodeVersionAlignment } from '../utils/nodeVersionAlignment.js';
import type {
  CheckResult,
  CheckViolation,
  PackageInfo,
  StructureCheckConfig,
} from '../types/structureTypes.js';

const CHECKER_NAME = 'node-version';

interface CheckerOptions {
  repoRoot?: string;
  targets?: string[];
}

/**
 * Checks that `.nvmrc` and `package.json#engines.node` agree on a Node version,
 * so install-time and runtime guards cannot drift. Violations are reported
 * against `.nvmrc` regardless of which file is out of sync.
 */
export function runNodeVersionChecker(
  _packages: PackageInfo[],
  config: StructureCheckConfig,
  options?: CheckerOptions
): CheckResult {
  const enabled = config.checkers[CHECKER_NAME]?.enabled !== false;
  if (!enabled) {
    return { checker: CHECKER_NAME, violations: [] };
  }

  const errors = checkNodeVersionAlignment(options?.repoRoot);
  const violations: CheckViolation[] = errors.map((message) => ({
    checker: CHECKER_NAME,
    file: '.nvmrc',
    message,
    rule: 'node-version-alignment',
  }));

  return { checker: CHECKER_NAME, violations };
}
