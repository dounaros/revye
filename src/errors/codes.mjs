/**
 * Canonical error-code catalogue for the Revye API.
 *
 * Codes are UPPER_SNAKE_CASE per CONFIG_NAMING.issueCodes and are shared by
 * exceptions (src/errors/) and diagnostic issues (src/contracts/issues.mjs).
 * Every code has a severity/category and stable human-readable description so
 * callers can branch on codes without parsing messages.
 */
export const ERROR_CATEGORIES = Object.freeze({
  INPUT: 'INPUT',
  CONFIG: 'CONFIG',
  IO: 'IO',
  PARSE: 'PARSE',
  VALIDATION: 'VALIDATION',
  STATE: 'STATE',
  INTERNAL: 'INTERNAL',
});
