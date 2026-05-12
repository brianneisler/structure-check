import { mkdir, mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PackageInfo } from '../../src/types/structureTypes.js';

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
