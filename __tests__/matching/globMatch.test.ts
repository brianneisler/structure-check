import { describe, expect, it } from 'vitest';
import { matchesAny, matchesGlob } from '../../src/matching/globMatch.js';

const INDEX_PATTERN = '**/index.ts';
const DTS_PATTERN = '**/*.d.ts';
const ENTRY_CLIENT_PATTERN = '**/entry.client.tsx';

describe('matchesGlob', () => {
  it('matches double-star prefix patterns', () => {
    expect(matchesGlob('some/path/index.ts', INDEX_PATTERN)).toBe(true);
    expect(matchesGlob('index.ts', INDEX_PATTERN)).toBe(true);
    expect(matchesGlob('deep/nested/index.ts', INDEX_PATTERN)).toBe(true);
  });

  it('rejects non-matching paths', () => {
    expect(matchesGlob('some/path/foo.ts', INDEX_PATTERN)).toBe(false);
    expect(matchesGlob('index.tsx', INDEX_PATTERN)).toBe(false);
  });

  it('matches wildcard extension patterns', () => {
    expect(matchesGlob('foo.d.ts', DTS_PATTERN)).toBe(true);
    expect(matchesGlob('deep/path/bar.d.ts', DTS_PATTERN)).toBe(true);
    expect(matchesGlob('foo.ts', DTS_PATTERN)).toBe(false);
  });

  it('matches exact filename patterns', () => {
    expect(matchesGlob('entry.client.tsx', ENTRY_CLIENT_PATTERN)).toBe(true);
    expect(matchesGlob('src/entry.client.tsx', ENTRY_CLIENT_PATTERN)).toBe(true);
    expect(matchesGlob('entry.server.tsx', ENTRY_CLIENT_PATTERN)).toBe(false);
  });

  it('normalizes backslashes to forward slashes', () => {
    expect(matchesGlob('some\\path\\index.ts', INDEX_PATTERN)).toBe(true);
  });
});

describe('matchesAny', () => {
  const patterns = [INDEX_PATTERN, '**/types.ts', DTS_PATTERN];

  it('returns true when any pattern matches', () => {
    expect(matchesAny('foo/index.ts', patterns)).toBe(true);
    expect(matchesAny('types.ts', patterns)).toBe(true);
    expect(matchesAny('bar.d.ts', patterns)).toBe(true);
  });

  it('returns false when no pattern matches', () => {
    expect(matchesAny('foo.ts', patterns)).toBe(false);
    expect(matchesAny('service.ts', patterns)).toBe(false);
  });

  it('returns false for empty patterns', () => {
    expect(matchesAny('anything.ts', [])).toBe(false);
  });
});
