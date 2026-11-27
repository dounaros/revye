/**
 * Minimal, deterministic configuration fixtures for unit tests.
 * Each fixture is a self-contained input; tests assert the exact normalized output
 * or canonical error code produced by `parseConfig` / `parseConfigText`.
 */

export const validConfigJson = JSON.stringify({
  dir: '  corpus  ',
  out: 'reports/map.md',
  max_files: 4,
  max_file_bytes: 2048,
  max_records: 12,
  max_issues: 7,
});

export const minimalConfigJson = '{}';

export const invalidJsonText = '{ "dir": ';

export const unknownKeyConfig = { dir: '.', unexpected: true };

export const duplicateKeyConfig = '{"max_files": 2, "maxFiles": 3}';

export const badTypeConfig = { maxFiles: '4' };

export const zeroBoundConfig = { maxFileBytes: 0 };

export const unsafeIntegerConfig = { maxRecords: Number.MAX_SAFE_INTEGER + 1 };

export const emptyRequiredConfig = { dir: '   ' };

export const nonObjectConfig = '["not", "an", "object"]';

/** Expected fully-resolved configuration for `validConfigJson`. */
export const expectedValidConfig = Object.freeze({
  dir: 'corpus',
  out: 'reports/map.md',
  maxFiles: 4,
  maxFileBytes: 2048,
  maxRecords: 12,
  maxIssues: 7,
});
