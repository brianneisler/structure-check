import { readdir } from 'fs/promises';
import { join, relative } from 'node:path';
import { matchesAny } from '../matching/globMatch.js';
import type {
  CheckResult,
  CheckViolation,
  PackageInfo,
  StructureCheckConfig,
} from '../types/structureTypes.js';

const CHECKER_NAME = 'build-artifacts';

const BUILD_ARTIFACT_EXTENSIONS = ['.js', '.js.map', '.d.ts', '.d.ts.map'];

function isBuildArtifact(name: string): boolean {
  return BUILD_ARTIFACT_EXTENSIONS.some((ext) => name.endsWith(ext));
}

function getCheckerConfig(config: StructureCheckConfig): {
  exemptPatterns: string[];
} {
  const checker = config.checkers[CHECKER_NAME];
  return { exemptPatterns: checker?.exemptPatterns ?? [] };
}

async function collectBuildArtifacts(
  dir: string,
  basePath: string,
  files: string[]
): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    const relPath = relative(basePath, fullPath).replace(/\\/g, '/');

    if (entry.isDirectory()) {
      await collectBuildArtifacts(fullPath, basePath, files);
    } else if (isBuildArtifact(entry.name)) {
      files.push(relPath);
    }
  }
}

async function checkPackage(
  pkg: PackageInfo,
  config: StructureCheckConfig
): Promise<CheckViolation[]> {
  const workspaceKey = pkg.relativePath.replace(/\\/g, '/');
  const workspaceConfig = config.workspaces?.[workspaceKey];
  if (workspaceConfig?.skip) {
    return [];
  }

  const srcDir = join(pkg.path, 'src');
  const { exemptPatterns } = getCheckerConfig(config);

  const artifacts: string[] = [];
  await collectBuildArtifacts(srcDir, srcDir, artifacts);

  const pkgRel = pkg.relativePath.replace(/\\/g, '/');
  const violations: CheckViolation[] = [];

  for (const artifact of artifacts) {
    if (matchesAny(artifact, exemptPatterns)) {
      continue;
    }

    const fullPath = `${pkgRel}/src/${artifact}`;
    violations.push({
      checker: CHECKER_NAME,
      file: fullPath,
      message: 'Build artifact found in src/ directory',
      rule: 'build-artifact',
    });
  }

  return violations;
}

export async function runBuildArtifactsChecker(
  packages: PackageInfo[],
  config: StructureCheckConfig
): Promise<CheckResult> {
  const violations: CheckViolation[] = [];

  for (const pkg of packages) {
    const pkgViolations = await checkPackage(pkg, config);
    violations.push(...pkgViolations);
  }

  return { checker: CHECKER_NAME, violations };
}
