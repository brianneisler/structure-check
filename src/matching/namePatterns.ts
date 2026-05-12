/**
 * Named pattern matching for folder-structure validation.
 * Patterns: *, *.ext (glob), {kebab-case}, {PascalCase}, {camelCase},
 * composite (prefix/suffix + named), or literal strings.
 */

import { minimatch } from 'minimatch';

const KEBAB_CASE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const PASCAL_CASE = /^[A-Z][a-zA-Z0-9]*$/;
const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/;

function isGlobPattern(pattern: string): boolean {
  return pattern !== '*' && pattern.includes('*');
}

interface CompositeMatch {
  named: 'camelCase' | 'kebab-case' | 'PascalCase';
  prefix: string;
  suffix: string;
}

function parseCompositePattern(pattern: string): CompositeMatch | null {
  const m = /^(.*?)\{(kebab-case|PascalCase|camelCase)\}(.*)$/.exec(pattern);
  if (!m || (m[1] === '' && m[3] === '')) {
    return null;
  }
  return { named: m[2] as CompositeMatch['named'], prefix: m[1], suffix: m[3] };
}

function getNamedRegex(named: CompositeMatch['named']): RegExp {
  if (named === 'kebab-case') {
    return KEBAB_CASE;
  }
  if (named === 'PascalCase') {
    return PASCAL_CASE;
  }
  return CAMEL_CASE;
}

function matchesComposite(parsed: CompositeMatch, name: string): boolean {
  if (!name.startsWith(parsed.prefix) || !name.endsWith(parsed.suffix)) {
    return false;
  }
  const middle = name.slice(parsed.prefix.length, name.length - parsed.suffix.length);
  if (middle.length === 0) {
    return false;
  }
  return getNamedRegex(parsed.named).test(middle);
}

function matchSimpleNamed(pattern: string, name: string, forFile: boolean): boolean | null {
  const target = forFile ? getFileStem(name) : name;
  if (pattern === '{kebab-case}') {
    return KEBAB_CASE.test(target);
  }
  if (pattern === '{PascalCase}') {
    return PASCAL_CASE.test(target);
  }
  if (pattern === '{camelCase}') {
    return CAMEL_CASE.test(target);
  }
  return null;
}

export function matchesNamePattern(
  pattern: string,
  name: string,
  options: { forFile?: boolean } = {}
): boolean {
  if (pattern === '*') {
    return true;
  }
  if (isGlobPattern(pattern)) {
    return minimatch(name, pattern);
  }

  const composite = parseCompositePattern(pattern);
  if (composite) {
    return matchesComposite(composite, name);
  }

  const simple = matchSimpleNamed(pattern, name, options.forFile ?? false);
  if (simple !== null) {
    return simple;
  }

  return name === pattern;
}

export function matchesAnyPattern(
  patterns: string[],
  name: string,
  options: { forFile?: boolean } = {}
): boolean {
  return patterns.some((p) => matchesNamePattern(p, name, options));
}

function getFileStem(filename: string): string {
  const firstDot = filename.indexOf('.');
  return firstDot === -1 ? filename : filename.slice(0, firstDot);
}
