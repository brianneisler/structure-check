/**
 * structure-check — Programmatic API
 *
 * Enforce directory structure, source-test alignment, build-artifact hygiene,
 * and Node version alignment in TypeScript/JavaScript projects.
 */

export { runStructureCheck } from './core/runStructureCheck.js';
export type {
  RunStructureCheckOptions,
  RunStructureCheckResult,
} from './core/runStructureCheck.js';
export { loadConfig, getDefaultConfig } from './core/loadConfig.js';
export { discoverPackages } from './core/discoverPackages.js';
export { formatAsJson } from './reporter/jsonReporter.js';
export type { JsonReport } from './reporter/jsonReporter.js';
export type {
  BuildArtifactsCheckerConfig,
  CheckResult,
  CheckViolation,
  CheckerConfigBase,
  FolderStructureCheckerConfig,
  FolderStructureRule,
  NodeVersionCheckerConfig,
  PackageInfo,
  StructureCheckConfig,
  TestAlignmentCheckerConfig,
  WorkspaceOverride,
} from './types/structureTypes.js';
