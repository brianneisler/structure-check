import type {
  CheckResult,
  CheckViolation,
  FolderStructureCheckerConfig,
  PackageInfo,
  StructureCheckConfig,
} from '../types/structureTypes.js';
import { walkAndValidateFolderStructure } from './folderStructureWalker.js';

const CHECKER_NAME = 'folder-structure';

const DEFAULT_IGNORE_PATTERNS = [
  'node_modules',
  'dist',
  'build',
  'coverage',
  'reports',
  '.git',
  '.cursor',
  '.claude',
  '.github',
  '.husky',
  '.vscode',
  'public',
  'tmp',
];

function getCheckerConfig(config: StructureCheckConfig): FolderStructureCheckerConfig {
  const checker = config.checkers[CHECKER_NAME] as FolderStructureCheckerConfig | undefined;
  return {
    ignorePatterns: checker?.ignorePatterns ?? DEFAULT_IGNORE_PATTERNS,
    rules: checker?.rules ?? [],
  };
}

export async function runFolderStructureChecker(
  _packages: PackageInfo[],
  config: StructureCheckConfig,
  options?: { repoRoot?: string }
): Promise<CheckResult> {
  const repoRoot = options?.repoRoot ?? process.cwd();
  const checkerConfig = getCheckerConfig(config);

  if ((checkerConfig.rules ?? []).length === 0) {
    return { checker: CHECKER_NAME, violations: [] };
  }

  const violations: CheckViolation[] = [];
  await walkAndValidateFolderStructure(repoRoot, repoRoot, checkerConfig, violations);

  return { checker: CHECKER_NAME, violations };
}
