import { writeFile } from 'fs/promises';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fileExists, readJsonFile } from '../../src/utils/fileUtils.js';
import { getTempDir, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

describe('fileExists', () => {
  it('returns true for an existing file', async () => {
    const path = join(getTempDir(), 'present.txt');
    await writeFile(path, 'hello');
    expect(await fileExists(path)).toBe(true);
  });

  it('returns false for a missing file', async () => {
    const path = join(getTempDir(), 'absent.txt');
    expect(await fileExists(path)).toBe(false);
  });
});

describe('readJsonFile', () => {
  it('parses valid JSON into a typed object', async () => {
    const path = join(getTempDir(), 'good.json');
    await writeFile(path, JSON.stringify({ name: 'alpha', count: 2 }));
    const result = await readJsonFile<{ count: number; name: string }>(path);
    expect(result).toEqual({ count: 2, name: 'alpha' });
  });

  it('returns null when the file does not exist', async () => {
    const path = join(getTempDir(), 'missing.json');
    expect(await readJsonFile(path)).toBeNull();
  });

  it('returns null when the file is malformed JSON', async () => {
    const path = join(getTempDir(), 'broken.json');
    await writeFile(path, '{ not valid json');
    expect(await readJsonFile(path)).toBeNull();
  });

  it('returns null when the file is empty', async () => {
    const path = join(getTempDir(), 'empty.json');
    await writeFile(path, '');
    expect(await readJsonFile(path)).toBeNull();
  });
});
