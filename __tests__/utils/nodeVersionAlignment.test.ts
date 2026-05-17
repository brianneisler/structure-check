import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkNodeVersionAlignment } from '../../src/utils/nodeVersionAlignment.js';
import { writeFixture } from '../helpers/tempDir.js';

let repoRoot: string;

beforeEach(async () => {
  repoRoot = await mkdtemp(join(tmpdir(), 'structure-nva-'));
});

afterEach(async () => {
  await rm(repoRoot, { force: true, recursive: true });
});

describe('checkNodeVersionAlignment', () => {
  it('returns no errors when .nvmrc and engines.node agree on full semver', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '20.10.0',
      'package.json': JSON.stringify({ engines: { node: '^20.0.0' } }),
    });

    expect(checkNodeVersionAlignment(repoRoot)).toEqual([]);
  });

  it('accepts a bare-major .nvmrc against a compatible engines.node', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '20',
      'package.json': JSON.stringify({ engines: { node: '>=20.0.0' } }),
    });

    expect(checkNodeVersionAlignment(repoRoot)).toEqual([]);
  });

  it('reports an error when versions disagree', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '24.13.1',
      'package.json': JSON.stringify({ engines: { node: '^25.0.0' } }),
    });

    const errors = checkNodeVersionAlignment(repoRoot);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('does not satisfy package.json');
  });

  it('reports an error when .nvmrc is missing', async () => {
    await writeFixture(repoRoot, {
      'package.json': JSON.stringify({ engines: { node: '^20.0.0' } }),
    });

    const errors = checkNodeVersionAlignment(repoRoot);
    expect(errors[0]).toContain('Unable to read .nvmrc');
  });

  it('reports an error when engines.node is missing', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '20.10.0',
      'package.json': JSON.stringify({}),
    });

    const errors = checkNodeVersionAlignment(repoRoot);
    expect(errors).toEqual(['package.json is missing "engines.node".']);
  });

  it('reports an error when engines.node is not a valid range', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '20.10.0',
      'package.json': JSON.stringify({ engines: { node: 'definitely-not-a-range' } }),
    });

    const errors = checkNodeVersionAlignment(repoRoot);
    expect(errors[0]).toContain('not a valid semver range');
  });

  it('reports an error when .nvmrc is not a valid version', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': 'not-a-version',
      'package.json': JSON.stringify({ engines: { node: '^20.0.0' } }),
    });

    const errors = checkNodeVersionAlignment(repoRoot);
    expect(errors[0]).toContain('does not contain a valid Node version');
  });

  it('reports an error when .nvmrc is empty', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '',
      'package.json': JSON.stringify({ engines: { node: '^20.0.0' } }),
    });

    const errors = checkNodeVersionAlignment(repoRoot);
    expect(errors[0]).toContain('.nvmrc is empty');
  });
});
