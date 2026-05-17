import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import semver from 'semver';

/**
 * Validates that `.nvmrc` and `package.json#engines.node` agree on a Node
 * version, so install-time and runtime guards do not drift apart.
 *
 * `.nvmrc` is treated as the canonical pinned version (must be a valid semver).
 * `package.json#engines.node` must be a valid semver range and must accept the
 * canonical pin.
 *
 * Returns an array of error messages; empty array means alignment is OK.
 */

interface PackageJsonEngines {
  engines?: {
    node?: string;
  };
}

export function checkNodeVersionAlignment(repoRoot: string = process.cwd()): string[] {
  const errors: string[] = [];

  let nvmrc: string;
  try {
    nvmrc = readFileSync(resolve(repoRoot, '.nvmrc'), 'utf8').trim();
  } catch (error) {
    errors.push(`Unable to read .nvmrc: ${(error as Error).message}`);
    return errors;
  }

  if (!nvmrc) {
    errors.push('.nvmrc is empty. Pin a Node version (e.g. "20.10.0" or "20").');
    return errors;
  }

  let enginesNode: string | undefined;
  let packageJsonPath: string;
  try {
    packageJsonPath = resolve(repoRoot, 'package.json');
    const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8')) as PackageJsonEngines;
    enginesNode = pkg.engines?.node;
  } catch (error) {
    errors.push(`Unable to read package.json: ${(error as Error).message}`);
    return errors;
  }

  if (!enginesNode) {
    errors.push('package.json is missing "engines.node".');
    return errors;
  }

  if (!semver.validRange(enginesNode)) {
    errors.push(
      `package.json "engines.node" is not a valid semver range (got ${JSON.stringify(enginesNode)}).`
    );
    return errors;
  }

  // `.nvmrc` may hold a bare major (e.g. "20") or a full semver (e.g. "20.10.0").
  // Resolve to a coerced version so we can test the engines range against it.
  const canonical = semver.coerce(nvmrc);
  if (!canonical) {
    errors.push(`.nvmrc does not contain a valid Node version (got ${JSON.stringify(nvmrc)}).`);
    return errors;
  }

  if (!semver.satisfies(canonical.version, enginesNode)) {
    errors.push(
      `Pinned Node from .nvmrc (${nvmrc}) does not satisfy package.json "engines.node" (${enginesNode}). ` +
        `Update one so they agree (recommended: "engines.node": ">=${canonical.major}").`
    );
  }

  return errors;
}
