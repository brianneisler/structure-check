import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/core/loadConfig.js';
import type { StructureCheckConfig } from '../../src/types/structureTypes.js';
import { createFile, getTempDir, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const CHECKER_NAME = 'test-alignment';
const INDEX_TS_PATTERN = '**/index.ts';

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

describe('loadConfig', () => {
  it('loads JSON config when present', async () => {
    const config: StructureCheckConfig = {
      checkers: {
        [CHECKER_NAME]: {
          enabled: true,
          exemptDirectories: ['config'],
          exemptPatterns: [INDEX_TS_PATTERN],
        },
      },
      workspaces: {},
    };
    await createFile('structure.config.json', JSON.stringify(config));

    const loaded = await loadConfig(getTempDir());

    expect(loaded.checkers[CHECKER_NAME]?.exemptPatterns).toEqual([INDEX_TS_PATTERN]);
  });

  it('returns default config when no config file exists', async () => {
    const config = await loadConfig(getTempDir());

    const checker = config.checkers[CHECKER_NAME];
    expect(checker).toBeDefined();
    expect(checker?.enabled).toBe(true);
    expect(checker?.exemptPatterns).toContain(INDEX_TS_PATTERN);
  });
});
