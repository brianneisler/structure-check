import { minimatch } from 'minimatch';

/**
 * Returns true if the path matches the glob pattern.
 * Path should use forward slashes (normalized).
 */
export function matchesGlob(path: string, pattern: string): boolean {
  const normalized = path.replace(/\\/g, '/');
  return minimatch(normalized, pattern);
}

/**
 * Returns true if the path matches any of the glob patterns.
 */
export function matchesAny(path: string, patterns: string[]): boolean {
  return patterns.some((p) => matchesGlob(path, p));
}
