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
