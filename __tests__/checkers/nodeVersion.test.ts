import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runNodeVersionChecker } from '../../src/checkers/nodeVersion.js';
import type { StructureCheckConfig } from '../../src/types/structureTypes.js';
import { writeFixture } from '../helpers/tempDir.js';

const CHECKER = 'node-version';
const RULE = 'node-version-alignment';

const DEFAULT_CONFIG: StructureCheckConfig = {
  checkers: {
    [CHECKER]: { enabled: true },
  },
  workspaces: {},
};

let repoRoot: string;

beforeEach(async () => {
  repoRoot = await mkdtemp(join(tmpdir(), 'structure-node-version-'));
});

afterEach(async () => {
  await rm(repoRoot, { force: true, recursive: true });
});

describe('runNodeVersionChecker', () => {
  it('returns no violations when .nvmrc and engines.node agree', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '24.13.1',
      'package.json': JSON.stringify({ engines: { node: '^24.13.0' } }),
    });

    const result = runNodeVersionChecker([], DEFAULT_CONFIG, { repoRoot });

    expect(result.violations).toEqual([]);
    expect(result.checker).toBe(CHECKER);
  });

  it('accepts a bare major in .nvmrc satisfying engines.node', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '20',
      'package.json': JSON.stringify({ engines: { node: '>=20.0.0' } }),
    });

    const result = runNodeVersionChecker([], DEFAULT_CONFIG, { repoRoot });

    expect(result.violations).toEqual([]);
  });

  it('reports a violation when versions disagree', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '24.13.1',
      'package.json': JSON.stringify({ engines: { node: '^25.0.0' } }),
    });

    const result = runNodeVersionChecker([], DEFAULT_CONFIG, { repoRoot });

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]).toMatchObject({
      checker: CHECKER,
      file: '.nvmrc',
      rule: RULE,
    });
  });

  it('reports a violation when engines.node is missing', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '24.13.1',
      'package.json': JSON.stringify({}),
    });

    const result = runNodeVersionChecker([], DEFAULT_CONFIG, { repoRoot });

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].message).toContain('engines.node');
  });

  it('returns no violations when disabled', async () => {
    await writeFixture(repoRoot, {
      '.nvmrc': '24.13.1',
      'package.json': JSON.stringify({ engines: { node: '^25.0.0' } }),
    });

    const disabled: StructureCheckConfig = {
      checkers: { [CHECKER]: { enabled: false } },
      workspaces: {},
    };

    const result = runNodeVersionChecker([], disabled, { repoRoot });

    expect(result.violations).toEqual([]);
  });
});
