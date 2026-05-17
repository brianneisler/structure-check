import { readdir, stat } from 'fs/promises';
import { join } from 'node:path';
import type { PackageInfo, StructureCheckConfig } from '../types/structureTypes.js';

/**
 * Discover packages to check.
 *
 * - Any subdirectory of `packages/` that has a `src/` folder becomes a package.
 * - Any directory listed in `config.rootDirs` (e.g. `"scripts"`) that has a
 *   `src/` folder also becomes a package.
 */
export async function discoverPackages(
  repoRoot: string,
  config?: StructureCheckConfig
): Promise<PackageInfo[]> {
  const packages: PackageInfo[] = [];

  const packagesDir = join(repoRoot, 'packages');
  try {
    const entries = await readdir(packagesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const pkgPath = join(packagesDir, entry.name);
      const srcPath = join(pkgPath, 'src');
      const hasSrc = await hasSrcDirectory(srcPath);
      if (hasSrc) {
        packages.push({
          name: entry.name,
          path: pkgPath,
          relativePath: join('packages', entry.name),
        });
      }
    }
  } catch {
    // packages/ may not exist
  }

  for (const dir of config?.rootDirs ?? []) {
    const dirPath = join(repoRoot, dir);
    const srcPath = join(dirPath, 'src');
    const hasSrc = await hasSrcDirectory(srcPath);
    if (hasSrc) {
      packages.push({
        name: dir,
        path: dirPath,
        relativePath: dir,
      });
    }
  }

  return packages.sort((a, b) => a.name.localeCompare(b.name));
}

async function hasSrcDirectory(srcPath: string): Promise<boolean> {
  try {
    const st = await stat(srcPath);
    return st.isDirectory();
  } catch {
    return false;
  }
}
