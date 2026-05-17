import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runBuildArtifactsChecker } from '../../src/checkers/buildArtifacts.js';
import type { StructureCheckConfig } from '../../src/types/structureTypes.js';
import { createFile, makePkg, setupTempDir, teardownTempDir } from '../helpers/tempDir.js';

const RULE = 'build-artifact';
const CHECKER = 'build-artifacts';

const DEFAULT_CONFIG: StructureCheckConfig = {
  checkers: {
    [CHECKER]: { enabled: true, exemptPatterns: [] },
  },
  workspaces: {},
};

const PKG = 'mylib';
const SRC = `packages/${PKG}/src`;
const ALPHA_SRC_A_JS = 'packages/alpha/src/a.js';
const BETA_SRC_B_DTS_MAP = 'packages/beta/src/b.d.ts.map';

beforeEach(async () => {
  await setupTempDir();
});

afterEach(async () => {
  await teardownTempDir();
});

describe('runBuildArtifactsChecker', () => {
  it('reports .js files in src/', async () => {
    await createFile(`${SRC}/foo.ts`);
    await createFile(`${SRC}/foo.js`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0]).toMatchObject({
      checker: CHECKER,
      file: `${SRC}/foo.js`,
      rule: RULE,
    });
  });

  it('reports .js.map files in src/', async () => {
    await createFile(`${SRC}/foo.js.map`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].file).toBe(`${SRC}/foo.js.map`);
  });

  it('reports .d.ts files in src/', async () => {
    await createFile(`${SRC}/foo.d.ts`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].file).toBe(`${SRC}/foo.d.ts`);
  });

  it('reports .d.ts.map files in src/', async () => {
    await createFile(`${SRC}/foo.d.ts.map`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].file).toBe(`${SRC}/foo.d.ts.map`);
  });

  it('reports artifacts in nested directories', async () => {
    await createFile(`${SRC}/utils/helper.js`);
    await createFile(`${SRC}/utils/helper.js.map`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(2);
    const files = result.violations.map((v) => v.file).sort();
    expect(files).toEqual([`${SRC}/utils/helper.js`, `${SRC}/utils/helper.js.map`]);
  });

  it('does not report .ts or .tsx files', async () => {
    await createFile(`${SRC}/foo.ts`);
    await createFile(`${SRC}/Bar.tsx`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(0);
  });

  it('exempts files matching exemptPatterns', async () => {
    await createFile(`${SRC}/editor/codemirror/parser.js`);
    await createFile(`${SRC}/other.js`);

    const config: StructureCheckConfig = {
      checkers: {
        [CHECKER]: {
          enabled: true,
          exemptPatterns: ['editor/codemirror/parser.js'],
        },
      },
      workspaces: {},
    };

    const result = await runBuildArtifactsChecker([makePkg(PKG)], config);

    expect(result.violations).toHaveLength(1);
    expect(result.violations[0].file).toBe(`${SRC}/other.js`);
  });

  it('skips packages marked with skip in workspace config', async () => {
    await createFile(`${SRC}/foo.js`);

    const config: StructureCheckConfig = {
      ...DEFAULT_CONFIG,
      workspaces: { [`packages/${PKG}`]: { skip: true } },
    };

    const result = await runBuildArtifactsChecker([makePkg(PKG)], config);

    expect(result.violations).toHaveLength(0);
  });

  it('returns zero violations when src/ has no artifacts', async () => {
    await createFile(`${SRC}/foo.ts`);
    await createFile(`${SRC}/bar.ts`);
    await createFile(`${SRC}/__tests__/foo.test.ts`);

    const result = await runBuildArtifactsChecker([makePkg(PKG)], DEFAULT_CONFIG);

    expect(result.violations).toHaveLength(0);
  });

  it('reports artifacts across multiple packages', async () => {
    await createFile(ALPHA_SRC_A_JS);
    await createFile(BETA_SRC_B_DTS_MAP);

    const result = await runBuildArtifactsChecker(
      [makePkg('alpha'), makePkg('beta')],
      DEFAULT_CONFIG
    );

    expect(result.violations).toHaveLength(2);
    const files = result.violations.map((v) => v.file).sort();
    expect(files).toEqual([ALPHA_SRC_A_JS, BETA_SRC_B_DTS_MAP]);
  });
});
