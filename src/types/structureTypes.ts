/**
 * Shared types for the structure-check system.
 * Each checker receives packages and config, returns violations.
 */

export interface PackageInfo {
  name: string;
  path: string;
  relativePath: string;
}

export interface CheckViolation {
  checker: string;
  expected?: string;
  file: string;
  message: string;
  rule: string;
}

export interface CheckResult {
  checker: string;
  violations: CheckViolation[];
}

export interface FolderStructureRule {
  children?: {
    directories?: string[];
    files?: string[];
  };
  match: string;
  recursive?: boolean;
}

export interface FolderStructureCheckerConfig {
  enabled?: boolean;
  ignorePatterns?: string[];
  rules?: FolderStructureRule[];
}

export interface TestAlignmentCheckerConfig {
  enabled?: boolean;
  exemptDirectories?: string[];
  exemptPatterns?: string[];
}

export interface BuildArtifactsCheckerConfig {
  enabled?: boolean;
  exemptPatterns?: string[];
}

export interface NodeVersionCheckerConfig {
  enabled?: boolean;
}

export interface CheckerConfigBase {
  [key: string]: unknown;
  enabled?: boolean;
  exemptDirectories?: string[];
  exemptPatterns?: string[];
}

export interface WorkspaceOverride {
  [checkerName: string]: unknown;
  skip?: boolean;
}

export interface StructureCheckConfig {
  checkers: Partial<Record<string, CheckerConfigBase>>;
  /**
   * Additional top-level directories (besides `packages/*`) whose `src/`
   * subfolder should be treated as a checked package. Defaults to `[]`.
   * Example: `["scripts"]` includes `scripts/src/**` in test-alignment and
   * build-artifacts checks.
   */
  rootDirs?: string[];
  workspaces?: Record<string, WorkspaceOverride>;
}
