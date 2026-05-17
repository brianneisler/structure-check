import { readFile } from 'fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileExists } from '../utils/fileUtils.js';
import type { StructureCheckConfig } from '../types/structureTypes.js';

/**
 * Loads the structure-check config from one of:
 *   1. `structure.config.ts` (if present — dynamic import)
 *   2. `structure.config.json` (if present)
 *   3. Built-in defaults
 */
export async function loadConfig(repoRoot: string): Promise<StructureCheckConfig> {
  const tsPath = resolve(repoRoot, 'structure.config.ts');
  const jsonPath = resolve(repoRoot, 'structure.config.json');

  if (await fileExists(tsPath)) {
    const mod = (await import(pathToFileURL(tsPath).href)) as {
      default?: unknown;
    };
    return (mod.default ?? mod) as StructureCheckConfig;
  }

  if (await fileExists(jsonPath)) {
    const content = await readFile(jsonPath, 'utf8');
    return JSON.parse(content) as StructureCheckConfig;
  }

  return getDefaultConfig();
}

export function getDefaultConfig(): StructureCheckConfig {
  return {
    checkers: {
      'build-artifacts': {
        enabled: true,
        exemptPatterns: [],
      },
      'folder-structure': {
        enabled: true,
        ignorePatterns: [],
        rules: [],
      },
      'node-version': {
        enabled: true,
      },
      'test-alignment': {
        enabled: true,
        exemptDirectories: ['__tests__', '__mocks__', 'config', 'data', 'constants', 'styles'],
        exemptPatterns: ['**/index.ts', '**/types.ts', '**/errors.ts', '**/*.d.ts'],
      },
    },
    rootDirs: [],
    workspaces: {},
  };
}
