import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { discoverPackages } from '../../src/core/discoverPackages.js';
import { createFile, getTempDir, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const ALPHA_SRC_INDEX = 'packages/alpha/src/index.ts';

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

describe('discoverPackages', () => {
  it('finds packages with src/ directories', async () => {
    await createFile(ALPHA_SRC_INDEX);
    await createFile('packages/beta/src/index.ts');

    const packages = await discoverPackages(getTempDir());

    expect(packages).toHaveLength(2);
    expect(packages[0].name).toBe('alpha');
    expect(packages[1].name).toBe('beta');
  });

  it('skips packages without src/ directory', async () => {
    await createFile(ALPHA_SRC_INDEX);
    await createFile('packages/beta/lib/index.ts');

    const packages = await discoverPackages(getTempDir());

    expect(packages).toHaveLength(1);
    expect(packages[0].name).toBe('alpha');
  });

  it('returns sorted packages', async () => {
    await createFile('packages/zeta/src/index.ts');
    await createFile(ALPHA_SRC_INDEX);

    const packages = await discoverPackages(getTempDir());

    expect(packages[0].name).toBe('alpha');
    expect(packages[1].name).toBe('zeta');
  });

  it('returns empty array when packages dir does not exist', async () => {
    const packages = await discoverPackages(getTempDir());
    expect(packages).toEqual([]);
  });

  it('includes a directory listed in rootDirs when it has src/', async () => {
    await createFile(ALPHA_SRC_INDEX);
    await createFile('scripts/src/structure-check/config.ts');

    const packages = await discoverPackages(getTempDir(), {
      checkers: {},
      rootDirs: ['scripts'],
    });

    const scriptsPkg = packages.find((p) => p.name === 'scripts');
    expect(scriptsPkg).toBeDefined();
    expect(scriptsPkg?.relativePath).toBe('scripts');
  });

  it('does not include rootDirs entry when it has no src/', async () => {
    await createFile(ALPHA_SRC_INDEX);
    await createFile('scripts/foo.ts');

    const packages = await discoverPackages(getTempDir(), {
      checkers: {},
      rootDirs: ['scripts'],
    });

    expect(packages.find((p) => p.name === 'scripts')).toBeUndefined();
  });
});
