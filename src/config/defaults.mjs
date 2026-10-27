/**
 * Canonical defaults and naming rules for the Revye configuration contract.
 * All modules must consume config values from here instead of inline literals.
 */

/** Default directory scanned for corpus documents. */
export const DEFAULT_DIR = '.';

/** Default output path for the repository map command. */
export const DEFAULT_MAP_OUTPUT = 'docs/REPOSITORY_MAP.md';

/** Default configuration file name discovered in the target directory. */
export const DEFAULT_CONFIG_FILE = 'revye.config.json';

/** Text encoding used for all corpus and configuration reads/writes. */
export const DEFAULT_ENCODING = 'utf8';

/** Maximum number of validation issues printed or serialized in a summary. */
export const MAX_ISSUES_DISPLAY = 50;

/** Label used in the update-time histogram when a document has no update time. */
export const MISSING_TIME_LABEL = '(missing)';

/** Frozen safety limits for corpus scanning and validation. */
export const DEFAULT_CORPUS_LIMITS = Object.freeze({
  maxFileBytes: 300 * 1024,
  maxFiles: 10_000,
  maxRecords: 1_000_000,
});

/** Complete resolved configuration (all contract fields present). */
export const DEFAULT_CONFIG = Object.freeze({
  dir: DEFAULT_DIR,
  out: DEFAULT_MAP_OUTPUT,
  maxFiles: DEFAULT_CORPUS_LIMITS.maxFiles,
  maxFileBytes: DEFAULT_CORPUS_LIMITS.maxFileBytes,
  maxRecords: DEFAULT_CORPUS_LIMITS.maxRecords,
  maxIssues: MAX_ISSUES_DISPLAY,
});

/** Allowed configuration keys in camelCase. */
export const CONFIG_FIELD_NAMES = Object.freeze(Object.keys(DEFAULT_CONFIG));

/** CLI kebab-case flags mapped to camelCase configuration keys. */
export const CLI_OPTION_MAP = Object.freeze({
  '--dir': 'dir',
  '--out': 'out',
  '--max-files': 'maxFiles',
  '--max-file-bytes': 'maxFileBytes',
  '--max-records': 'maxRecords',
  '--max-issues': 'maxIssues',
  '--config': 'config',
});

/** Contract naming conventions, exposed for documentation and validation. */
export const CONFIG_NAMING = Object.freeze({
  configKeys: 'camelCase',
  cliFlags: 'kebab-case with -- prefix',
  configFile: '<camelCase-key>.json',
  issueCodes: 'UPPER_SNAKE_CASE',
});
