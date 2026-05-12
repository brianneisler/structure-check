import { runBuildArtifactsChecker } from '../checkers/buildArtifacts.js';
import { runFolderStructureChecker } from '../checkers/folderStructure.js';
import { runNodeVersionChecker } from '../checkers/nodeVersion.js';
import { runTestAlignmentChecker } from '../checkers/testAlignment.js';
import { discoverPackages } from './discoverPackages.js';
import type { CheckResult, PackageInfo, StructureCheckConfig } from '../types/structureTypes.js';

interface CheckerOptions {
  repoRoot?: string;
  targets?: string[];
}

const CHECKERS: {
  name: string;
  run: (
    packages: PackageInfo[],
    config: StructureCheckConfig,
    options?: CheckerOptions
  ) => CheckResult | Promise<CheckResult>;
}[] = [
  { name: 'test-alignment', run: runTestAlignmentChecker },
  { name: 'build-artifacts', run: runBuildArtifactsChecker },
  { name: 'folder-structure', run: runFolderStructureChecker },
  { name: 'node-version', run: runNodeVersionChecker },
];

export interface RunStructureCheckOptions {
  checker?: string;
  config: StructureCheckConfig;
  package?: string;
  targets?: string[];
}

export interface RunStructureCheckResult {
  results: CheckResult[];
  totalViolations: number;
  warnings: string[];
}

export async function runStructureCheck(
  repoRoot: string,
  options: RunStructureCheckOptions
): Promise<RunStructureCheckResult> {
  let packages = await discoverPackages(repoRoot, options.config);
  const { checker: checkerFilter, package: packageFilter, targets } = options;
  const warnings: string[] = [];

  if (packageFilter) {
    const filter = packageFilter.toLowerCase();
    packages = packages.filter((p) => p.name.toLowerCase() === filter);
  }

  if (checkerFilter && !CHECKERS.some((c) => c.name === checkerFilter)) {
    const available = CHECKERS.map((c) => c.name).join(', ');
    warnings.push(`Unknown checker "${checkerFilter}". Available: ${available}`);
  }

  const checkerNames = checkerFilter ? [checkerFilter] : CHECKERS.map((c) => c.name);

  const activeCheckers = CHECKERS.filter(
    ({ name }) => checkerNames.includes(name) && options.config.checkers[name]?.enabled !== false
  );

  const results: CheckResult[] = [];
  for (const { run } of activeCheckers) {
    const result = await run(packages, options.config, {
      repoRoot,
      targets,
    });
    results.push(result);
  }

  const totalViolations = results.reduce((s, r) => s + r.violations.length, 0);
  return { results, totalViolations, warnings };
}
