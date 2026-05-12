import { cp, mkdir, mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import type { PackageInfo } from '../../src/types/structureTypes.js';

const FIXTURES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');

let tempDir: string;

export function getTempDir(): string {
  return tempDir;
}

export async function setupTempDir(): Promise<void> {
  tempDir = await mkdtemp(join(tmpdir(), 'structure-check-'));
}

export async function teardownTempDir(): Promise<void> {
  await rm(tempDir, { force: true, recursive: true });
}

export async function createFile(relativePath: string, content = ''): Promise<void> {
  const fullPath = join(tempDir, relativePath);
  const dir = fullPath.slice(0, fullPath.lastIndexOf('/'));
  await mkdir(dir, { recursive: true });
  await writeFile(fullPath, content);
}

export function makePkg(name: string): PackageInfo {
  return {
    name,
    path: join(tempDir, 'packages', name),
    relativePath: `packages/${name}`,
  };
}

export async function writeFixture(repoRoot: string, files: Record<string, string>): Promise<void> {
  for (const [relPath, content] of Object.entries(files)) {
    const full = join(repoRoot, relPath);
    const dir = full.slice(0, full.lastIndexOf('/'));
    await mkdir(dir, { recursive: true });
    await writeFile(full, content);
  }
}

/**
 * Copies a named fixture from `__tests__/fixtures/<name>` into a fresh temp
 * directory and returns its absolute path. The caller is responsible for
 * cleanup (use `setupTempDir`/`teardownTempDir`, or `rm` the returned path).
 */
export async function copyFixture(fixtureName: string): Promise<string> {
  const source = join(FIXTURES_DIR, fixtureName);
  const dest = await mkdtemp(join(tmpdir(), `structure-check-fixture-${fixtureName}-`));
  await cp(source, dest, { recursive: true });
  return dest;
}
