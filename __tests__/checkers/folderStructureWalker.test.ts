import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isPathIgnored,
  walkAndValidateFolderStructure,
} from '../../src/checkers/folderStructureWalker.js';
import type {
  CheckViolation,
  FolderStructureCheckerConfig,
} from '../../src/types/structureTypes.js';

vi.mock('fs/promises', () => ({
  readdir: vi.fn(),
}));

const { readdir } = await import('fs/promises');
const mockReaddir = vi.mocked(readdir);

const RULE_MATCH_SRC = 'src';
const KEBAB_CASE_PATTERN = '{kebab-case}';

function makeDirEntry(name: string, isDir: boolean) {
  return { isDirectory: () => isDir, name };
}

describe('isPathIgnored', () => {
  it('returns true when any path segment matches an ignore pattern', () => {
    expect(isPathIgnored('packages/api/node_modules/foo', ['node_modules'])).toBe(true);
  });

  it('returns false when no segment matches', () => {
    expect(isPathIgnored('packages/api/src/routes', ['node_modules'])).toBe(false);
  });

  it('handles empty ignore patterns', () => {
    expect(isPathIgnored('some/path', [])).toBe(false);
  });

  it('normalizes backslashes to forward slashes', () => {
    expect(isPathIgnored('packages\\node_modules\\foo', ['node_modules'])).toBe(true);
  });

  it('matches multiple ignore patterns', () => {
    expect(isPathIgnored('a/dist/file.js', ['node_modules', 'dist'])).toBe(true);
    expect(isPathIgnored('a/node_modules/file.js', ['node_modules', 'dist'])).toBe(true);
  });
});

describe('walkAndValidateFolderStructure', () => {
  beforeEach(() => {
    mockReaddir.mockReset();
  });

  it('collects no violations when directory cannot be read', async () => {
    mockReaddir.mockRejectedValue(new Error('ENOENT'));
    const violations: CheckViolation[] = [];
    const config: FolderStructureCheckerConfig = { rules: [] };

    await walkAndValidateFolderStructure('/repo/src', '/repo', config, violations);

    expect(violations).toHaveLength(0);
  });

  it('skips ignored directories', async () => {
    const violations: CheckViolation[] = [];
    const config: FolderStructureCheckerConfig = {
      ignorePatterns: ['node_modules'],
      rules: [],
    };

    await walkAndValidateFolderStructure('/repo/node_modules', '/repo', config, violations);

    expect(violations).toHaveLength(0);
    expect(mockReaddir).not.toHaveBeenCalled();
  });

  it('recurses into subdirectories when no rules match', async () => {
    mockReaddir
      .mockResolvedValueOnce([makeDirEntry('sub', true)] as unknown as Awaited<
        ReturnType<typeof readdir>
      >)
      .mockResolvedValueOnce([]);
    const violations: CheckViolation[] = [];
    const config: FolderStructureCheckerConfig = { rules: [] };

    await walkAndValidateFolderStructure('/repo/src', '/repo', config, violations);

    expect(mockReaddir).toHaveBeenCalledTimes(2);
    expect(violations).toHaveLength(0);
  });

  it('reports invalid directory when it does not match allowed patterns', async () => {
    mockReaddir.mockResolvedValueOnce([makeDirEntry('BadName', true)] as unknown as Awaited<
      ReturnType<typeof readdir>
    >);
    mockReaddir.mockResolvedValueOnce([]);

    const violations: CheckViolation[] = [];
    const config: FolderStructureCheckerConfig = {
      rules: [
        {
          children: { directories: [KEBAB_CASE_PATTERN] },
          match: RULE_MATCH_SRC,
        },
      ],
    };

    await walkAndValidateFolderStructure('/repo/src', '/repo', config, violations);

    const dirViolations = violations.filter((v) => v.rule === 'invalid-directory');
    expect(dirViolations).toHaveLength(1);
    expect(dirViolations[0].file).toContain('BadName');
  });

  it('reports invalid file when it does not match allowed patterns', async () => {
    mockReaddir.mockResolvedValueOnce([makeDirEntry('bad.js', false)] as unknown as Awaited<
      ReturnType<typeof readdir>
    >);

    const violations: CheckViolation[] = [];
    const config: FolderStructureCheckerConfig = {
      rules: [
        {
          children: { files: ['*.ts'] },
          match: RULE_MATCH_SRC,
        },
      ],
    };

    await walkAndValidateFolderStructure('/repo/src', '/repo', config, violations);

    const fileViolations = violations.filter((v) => v.rule === 'invalid-file');
    expect(fileViolations).toHaveLength(1);
    expect(fileViolations[0].file).toContain('bad.js');
  });

  it('allows files and directories that match patterns', async () => {
    mockReaddir.mockResolvedValueOnce([
      makeDirEntry('foo-bar', true),
      makeDirEntry('index.ts', false),
    ] as unknown as Awaited<ReturnType<typeof readdir>>);
    mockReaddir.mockResolvedValueOnce([]);

    const violations: CheckViolation[] = [];
    const config: FolderStructureCheckerConfig = {
      rules: [
        {
          children: { directories: [KEBAB_CASE_PATTERN], files: ['*.ts'] },
          match: RULE_MATCH_SRC,
        },
      ],
    };

    await walkAndValidateFolderStructure('/repo/src', '/repo', config, violations);

    expect(violations).toHaveLength(0);
  });
});
