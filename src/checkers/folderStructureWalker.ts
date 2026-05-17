import { readdir } from 'fs/promises';
import { join, relative } from 'node:path';
import { matchesGlob } from '../matching/globMatch.js';
import { matchesAnyPattern } from '../matching/namePatterns.js';
import type {
  CheckViolation,
  FolderStructureCheckerConfig,
  FolderStructureRule,
} from '../types/structureTypes.js';

const CHECKER_NAME = 'folder-structure';

export function isPathIgnored(relPath: string, ignorePatterns: string[]): boolean {
  const segments = relPath.replace(/\\/g, '/').split('/');
  const ignoreSet = new Set(ignorePatterns);
  return segments.some((seg) => ignoreSet.has(seg));
}

function classifyMatchingRules(
  rules: FolderStructureRule[],
  relPath: string
): { direct: FolderStructureRule[]; recursive: FolderStructureRule[] } {
  const normalized = relPath.replace(/\\/g, '/');
  const direct: FolderStructureRule[] = [];
  const recursive: FolderStructureRule[] = [];

  for (const rule of rules) {
    if (matchesGlob(normalized, rule.match)) {
      direct.push(rule);
    } else if (rule.recursive && matchesGlob(normalized, `${rule.match}/**`)) {
      recursive.push(rule);
    }
  }
  return { direct, recursive };
}

function addUnique(arr: string[], items: string[]): void {
  for (const p of items) {
    if (!arr.includes(p)) {
      arr.push(p);
    }
  }
}

function collectPatterns(rules: FolderStructureRule[], key: 'directories' | 'files'): string[] {
  const result: string[] = [];
  for (const rule of rules) {
    const items = rule.children?.[key];
    if (items) {
      addUnique(result, items);
    }
  }
  return result;
}

/**
 * Merges children from matched rules. Direct-match rules take priority over
 * recursive-match rules: if any direct rule defines files (or directories),
 * only direct rules contribute to that property.
 */
function mergeChildrenFromMatches(matched: ReturnType<typeof classifyMatchingRules>): {
  directories: string[];
  files: string[];
} {
  const allRules = [...matched.direct, ...matched.recursive];
  const directDirs = collectPatterns(matched.direct, 'directories');
  const directFiles = collectPatterns(matched.direct, 'files');

  return {
    directories: directDirs.length > 0 ? directDirs : collectPatterns(allRules, 'directories'),
    files: directFiles.length > 0 ? directFiles : collectPatterns(allRules, 'files'),
  };
}

async function readDirEntries(
  dir: string
): Promise<null | { isDirectory: () => boolean; name: string }[]> {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }
}

function validateChild(
  opts: {
    childRelPath: string;
    isDir: boolean;
    name: string;
    patterns: string[];
  },
  violations: CheckViolation[]
): void {
  const { childRelPath, isDir, name, patterns } = opts;
  if (patterns.length === 0 || matchesAnyPattern(patterns, name, { forFile: !isDir })) {
    return;
  }
  const kind = isDir ? 'Directory' : 'File';
  const rule = isDir ? 'invalid-directory' : 'invalid-file';
  violations.push({
    checker: CHECKER_NAME,
    expected: patterns.join(', '),
    file: childRelPath,
    message: `${kind} "${name}" does not match allowed patterns`,
    rule,
  });
}

interface ProcessEntriesOptions {
  config: FolderStructureCheckerConfig;
  dir: string;
  directories: string[];
  entries: { isDirectory: () => boolean; name: string }[];
  files: string[];
  ignorePatterns: string[];
  relPath: string;
  repoRoot: string;
  violations: CheckViolation[];
}

async function processValidatedEntries(
  opts: ProcessEntriesOptions,
  walkAndValidate: (
    dir: string,
    repoRoot: string,
    config: FolderStructureCheckerConfig,
    violations: CheckViolation[]
  ) => Promise<void>
): Promise<void> {
  const {
    config,
    dir,
    directories,
    entries,
    files,
    ignorePatterns,
    relPath,
    repoRoot,
    violations,
  } = opts;
  for (const entry of entries) {
    const childRelPath = relPath === '' ? entry.name : `${relPath}/${entry.name}`;

    if (entry.isDirectory()) {
      const childIgnored = isPathIgnored(childRelPath, ignorePatterns);
      if (!childIgnored) {
        validateChild(
          { childRelPath, isDir: true, name: entry.name, patterns: directories },
          violations
        );
        await walkAndValidate(join(dir, entry.name), repoRoot, config, violations);
      }
    } else {
      validateChild({ childRelPath, isDir: false, name: entry.name, patterns: files }, violations);
    }
  }
}

async function walkUnmatchedDir(
  dir: string,
  repoRoot: string,
  config: FolderStructureCheckerConfig,
  violations: CheckViolation[]
): Promise<void> {
  const entries = await readDirEntries(dir);
  if (!entries) {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      await walkAndValidateFolderStructure(join(dir, entry.name), repoRoot, config, violations);
    }
  }
}

export async function walkAndValidateFolderStructure(
  dir: string,
  repoRoot: string,
  config: FolderStructureCheckerConfig,
  violations: CheckViolation[]
): Promise<void> {
  const relPath = relative(repoRoot, dir).replace(/\\/g, '/');

  if (isPathIgnored(relPath, config.ignorePatterns ?? [])) {
    return;
  }

  const matched = classifyMatchingRules(config.rules ?? [], relPath);
  if (matched.direct.length === 0 && matched.recursive.length === 0) {
    await walkUnmatchedDir(dir, repoRoot, config, violations);
    return;
  }

  const { directories, files } = mergeChildrenFromMatches(matched);
  const entries = await readDirEntries(dir);
  if (!entries) {
    return;
  }

  await processValidatedEntries(
    {
      config,
      dir,
      directories,
      entries,
      files,
      ignorePatterns: config.ignorePatterns ?? [],
      relPath,
      repoRoot,
      violations,
    },
    walkAndValidateFolderStructure
  );
}
