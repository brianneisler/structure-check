import { rm } from 'fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/core/loadConfig.js';
import { runStructureCheck } from '../../src/core/runStructureCheck.js';
import { copyFixture } from '../helpers/tempDir.js';

const CHECKER_NAMES = ['test-alignment', 'build-artifacts', 'folder-structure', 'node-version'];

let workdir: string;

afterEach(async () => {
  if (workdir) {
    await rm(workdir, { force: true, recursive: true });
  }
});

describe('multi-checker E2E against fixtures', () => {
  describe('violations-monorepo', () => {
    beforeEach(async () => {
      workdir = await copyFixture('violations-monorepo');
    });

    it('detects exactly one violation per checker', async () => {
      const config = await loadConfig(workdir);
      const { results, totalViolations, warnings } = await runStructureCheck(workdir, { config });

      expect(warnings).toEqual([]);
      expect(results.map((r) => r.checker).sort()).toEqual([...CHECKER_NAMES].sort());

      const byChecker = Object.fromEntries(results.map((r) => [r.checker, r.violations]));

      expect(byChecker['test-alignment']).toHaveLength(1);
      expect(byChecker['test-alignment'][0]).toMatchObject({
        file: 'packages/alpha/src/orphan.ts',
        rule: 'missing-test',
      });

      expect(byChecker['build-artifacts']).toHaveLength(1);
      expect(byChecker['build-artifacts'][0]).toMatchObject({
        file: 'packages/alpha/src/leaked.js',
        rule: 'build-artifact',
      });

      expect(byChecker['folder-structure']).toHaveLength(1);
      expect(byChecker['folder-structure'][0]).toMatchObject({
        rule: 'invalid-directory',
      });
      expect(byChecker['folder-structure'][0].file).toContain('BadName');

      expect(byChecker['node-version']).toHaveLength(1);
      expect(byChecker['node-version'][0]).toMatchObject({
        file: '.nvmrc',
        rule: 'node-version-alignment',
      });

      expect(totalViolations).toBe(4);
    });

    it('--checker flag isolates a single checker', async () => {
      const config = await loadConfig(workdir);
      const { results, totalViolations } = await runStructureCheck(workdir, {
        checker: 'test-alignment',
        config,
      });

      expect(results).toHaveLength(1);
      expect(results[0].checker).toBe('test-alignment');
      expect(totalViolations).toBe(1);
    });
  });

  describe('clean-monorepo', () => {
    beforeEach(async () => {
      workdir = await copyFixture('clean-monorepo');
    });

    it('reports zero violations across every checker', async () => {
      const config = await loadConfig(workdir);
      const { results, totalViolations, warnings } = await runStructureCheck(workdir, { config });

      expect(warnings).toEqual([]);
      expect(totalViolations).toBe(0);
      for (const r of results) {
        expect(r.violations, `${r.checker} should be clean`).toEqual([]);
      }
    });
  });

  describe('single-package', () => {
    beforeEach(async () => {
      workdir = await copyFixture('single-package');
    });

    it('reports zero violations when no packages/ exist', async () => {
      const config = await loadConfig(workdir);
      const { results, totalViolations } = await runStructureCheck(workdir, { config });

      expect(totalViolations).toBe(0);
      const nodeVersion = results.find((r) => r.checker === 'node-version');
      expect(nodeVersion?.violations).toEqual([]);
    });
  });
});
