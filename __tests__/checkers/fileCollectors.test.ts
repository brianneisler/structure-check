import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  collectSourceFiles,
  collectTestFiles,
  type TestFileEntry,
} from '../../src/checkers/fileCollectors.js';
import { createFile, getTempDir, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const FOO_TS = 'foo.ts';
const FOO_TEST_PATH = '__tests__/foo.test.ts';
const DOMAIN_HELPER_TS = 'domain/helper.ts';
const BAR_TEST_TSX = '__tests__/bar.test.tsx';
const HELPERS_UTIL_TEST = 'helpers/util.test.ts';
const DOMAIN_TEST = 'domain/__tests__/domain.test.ts';

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

describe('collectSourceFiles', () => {
  it('collects .ts and .tsx files', async () => {
    await createFile(FOO_TS);
    await createFile('bar.tsx');

    const files: string[] = [];
    await collectSourceFiles(getTempDir(), getTempDir(), files);

    expect(files.sort()).toEqual(['bar.tsx', FOO_TS]);
  });

  it('collects files from subdirectories', async () => {
    await createFile(DOMAIN_HELPER_TS);

    const files: string[] = [];
    await collectSourceFiles(getTempDir(), getTempDir(), files);

    expect(files).toEqual([DOMAIN_HELPER_TS]);
  });

  it('skips __tests__ directories', async () => {
    await createFile(FOO_TS);
    await createFile(FOO_TEST_PATH);

    const files: string[] = [];
    await collectSourceFiles(getTempDir(), getTempDir(), files);

    expect(files).toEqual([FOO_TS]);
  });

  it('skips __mocks__ directories', async () => {
    await createFile(FOO_TS);
    await createFile('__mocks__/foo.ts');

    const files: string[] = [];
    await collectSourceFiles(getTempDir(), getTempDir(), files);

    expect(files).toEqual([FOO_TS]);
  });

  it('skips .d.ts files', async () => {
    await createFile(FOO_TS);
    await createFile('foo.d.ts');

    const files: string[] = [];
    await collectSourceFiles(getTempDir(), getTempDir(), files);

    expect(files).toEqual([FOO_TS]);
  });

  it('skips non-ts files', async () => {
    await createFile(FOO_TS);
    await createFile('readme.md');
    await createFile('config.json');

    const files: string[] = [];
    await collectSourceFiles(getTempDir(), getTempDir(), files);

    expect(files).toEqual([FOO_TS]);
  });
});

describe('collectTestFiles', () => {
  it('collects .test.ts and .test.tsx files', async () => {
    await createFile(FOO_TEST_PATH);
    await createFile(BAR_TEST_TSX);

    const files: TestFileEntry[] = [];
    await collectTestFiles(getTempDir(), getTempDir(), files);

    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual([BAR_TEST_TSX, FOO_TEST_PATH]);
  });

  it('marks integration tests correctly', async () => {
    await createFile('__tests__/chess.integration.test.ts');
    await createFile('__tests__/board.test.ts');

    const files: TestFileEntry[] = [];
    await collectTestFiles(getTempDir(), getTempDir(), files);

    const integration = files.find((f) => f.path.includes('chess'));
    const unit = files.find((f) => f.path.includes('board'));

    expect(integration?.isIntegration).toBe(true);
    expect(unit?.isIntegration).toBe(false);
  });

  it('skips helpers directory inside __tests__', async () => {
    await createFile(FOO_TEST_PATH);
    await createFile('__tests__/helpers/setup.ts');

    const files: TestFileEntry[] = [];
    await collectTestFiles(getTempDir(), getTempDir(), files);

    expect(files).toHaveLength(1);
    expect(files[0].path).toBe(FOO_TEST_PATH);
  });

  it('skips fixtures directory inside __tests__', async () => {
    await createFile(FOO_TEST_PATH);
    await createFile('__tests__/fixtures/data.ts');

    const files: TestFileEntry[] = [];
    await collectTestFiles(getTempDir(), getTempDir(), files);

    expect(files).toHaveLength(1);
  });

  it('does NOT skip helpers directory outside __tests__', async () => {
    await createFile(HELPERS_UTIL_TEST);

    const files: TestFileEntry[] = [];
    await collectTestFiles(getTempDir(), getTempDir(), files);

    expect(files).toHaveLength(1);
    expect(files[0].path).toBe(HELPERS_UTIL_TEST);
  });

  it('collects tests from nested __tests__ directories', async () => {
    await createFile(DOMAIN_TEST);

    const files: TestFileEntry[] = [];
    await collectTestFiles(getTempDir(), getTempDir(), files);

    expect(files).toHaveLength(1);
    expect(files[0].path).toBe(DOMAIN_TEST);
  });
});
