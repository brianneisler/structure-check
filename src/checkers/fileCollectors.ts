import { readdir } from 'fs/promises';
import { join, relative } from 'node:path';

const SOURCE_EXTENSIONS = ['.ts', '.tsx'];
const TEST_EXTENSIONS = ['.test.ts', '.test.tsx'];
const INTEGRATION_SUFFIX = '.integration.test.';

export interface TestFileEntry {
  isIntegration: boolean;
  path: string;
}

export async function collectSourceFiles(
  dir: string,
  basePath: string,
  files: string[]
): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    const relPath = relative(basePath, fullPath);
    const relNormalized = relPath.replace(/\\/g, '/');

    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== '__mocks__') {
        await collectSourceFiles(fullPath, basePath, files);
      }
    } else if (isSourceFile(entry.name)) {
      files.push(relNormalized);
    }
  }
}

function isSourceFile(name: string): boolean {
  return SOURCE_EXTENSIONS.some((ext) => name.endsWith(ext)) && !name.endsWith('.d.ts');
}

export async function collectTestFiles(
  dir: string,
  basePath: string,
  files: TestFileEntry[],
  insideTestsDir = false
): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    const relPath = relative(basePath, fullPath);
    const relNormalized = relPath.replace(/\\/g, '/');

    if (entry.isDirectory()) {
      const shouldSkip = insideTestsDir && (entry.name === 'helpers' || entry.name === 'fixtures');
      if (!shouldSkip) {
        const isTestsDir = entry.name === '__tests__';
        await collectTestFiles(fullPath, basePath, files, insideTestsDir || isTestsDir);
      }
    } else if (isTestFile(entry.name)) {
      const isIntegration = entry.name.includes(INTEGRATION_SUFFIX);
      files.push({ isIntegration, path: relNormalized });
    }
  }
}

function isTestFile(name: string): boolean {
  return TEST_EXTENSIONS.some((ext) => name.endsWith(ext)) && !name.endsWith('.test-d.ts');
}
