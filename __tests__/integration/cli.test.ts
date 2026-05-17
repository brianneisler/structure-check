import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { rm } from 'fs/promises';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { copyFixture } from '../helpers/tempDir.js';
import type { JsonReport } from '../../src/reporter/jsonReporter.js';

const execFileAsync = promisify(execFile);

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CLI_PATH = resolve(PROJECT_ROOT, 'dist', 'cli.js');
const PKG_VERSION = '0.1.0';

interface CliResult {
  code: number;
  stderr: string;
  stdout: string;
}

async function runCli(args: string[], opts: { cwd?: string } = {}): Promise<CliResult> {
  try {
    const { stderr, stdout } = await execFileAsync('node', [CLI_PATH, ...args], {
      cwd: opts.cwd ?? PROJECT_ROOT,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    });
    return { code: 0, stderr, stdout };
  } catch (error) {
    const err = error as { code?: number; stderr?: string; stdout?: string };
    return { code: err.code ?? 1, stderr: err.stderr ?? '', stdout: err.stdout ?? '' };
  }
}

let workdir: string;

beforeAll(async () => {
  if (process.env.SKIP_BUILD === '1' && existsSync(CLI_PATH)) {
    return;
  }
  const { execFile: ef } = await import('child_process');
  await new Promise<void>((resolvePromise, rejectPromise) => {
    ef('npm', ['run', 'build'], { cwd: PROJECT_ROOT }, (err) => {
      if (err) {
        rejectPromise(err);
      } else {
        resolvePromise();
      }
    });
  });
}, 60_000);

afterEach(async () => {
  if (workdir) {
    await rm(workdir, { force: true, recursive: true });
    workdir = '';
  }
});

describe('CLI end-to-end (subprocess)', () => {
  it('--version prints the package version', async () => {
    const { code, stdout } = await runCli(['--version']);
    expect(code).toBe(0);
    expect(stdout.trim()).toBe(PKG_VERSION);
  });

  it('exits 0 on a clean monorepo', async () => {
    workdir = await copyFixture('clean-monorepo');
    const { code, stdout } = await runCli(['--root', workdir]);
    expect(code).toBe(0);
    expect(stdout).toContain('PASSED');
  });

  it('exits 1 and reports violations on a dirty monorepo', async () => {
    workdir = await copyFixture('violations-monorepo');
    const { code, stdout } = await runCli(['--root', workdir]);
    expect(code).toBe(1);
    expect(stdout).toContain('orphan.ts');
    expect(stdout).toContain('leaked.js');
    expect(stdout).toContain('BadName');
    expect(stdout).toContain('.nvmrc');
  });

  it('--format json produces a parseable JsonReport', async () => {
    workdir = await copyFixture('violations-monorepo');
    const { code, stdout } = await runCli(['--root', workdir, '--format', 'json']);
    expect(code).toBe(1);

    const report = JSON.parse(stdout) as JsonReport;
    expect(report.totalViolations).toBe(4);
    expect(report.warnings).toEqual([]);
    expect(report.results.map((r) => r.checker).sort()).toEqual(
      ['build-artifacts', 'folder-structure', 'node-version', 'test-alignment'].sort()
    );
  });

  it('--checker filters to a single checker', async () => {
    workdir = await copyFixture('violations-monorepo');
    const { code, stdout } = await runCli([
      '--root',
      workdir,
      '--checker',
      'test-alignment',
      '--format',
      'json',
    ]);
    expect(code).toBe(1);

    const report = JSON.parse(stdout) as JsonReport;
    expect(report.results).toHaveLength(1);
    expect(report.results[0].checker).toBe('test-alignment');
    expect(report.totalViolations).toBe(1);
  });

  it('--checker bogus emits a warning and exits 1', async () => {
    workdir = await copyFixture('clean-monorepo');
    const { code, stdout } = await runCli(['--root', workdir, '--checker', 'nonexistent']);
    expect(code).toBe(1);
    expect(stdout).toContain('Unknown checker');
    expect(stdout).not.toContain('PASSED');
  });

  it('--package restricts scope to a single workspace', async () => {
    workdir = await copyFixture('violations-monorepo');
    const { code, stdout } = await runCli([
      '--root',
      workdir,
      '--package',
      'nonexistent',
      '--checker',
      'test-alignment',
      '--format',
      'json',
    ]);
    expect(code).toBe(0);

    const report = JSON.parse(stdout) as JsonReport;
    expect(report.totalViolations).toBe(0);
  });

  it('--root <path> works when cwd is unrelated', async () => {
    workdir = await copyFixture('clean-monorepo');
    const { code } = await runCli(['--root', workdir], { cwd: '/' });
    expect(code).toBe(0);
  });
});
