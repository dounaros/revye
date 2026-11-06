/**
 * Canonical issue codes and factory for validation/parsing diagnostics.
 * Codes are sourced from the unified catalogue so issues and thrown errors
 * always share the same UPPER_SNAKE_CASE vocabulary.
 */
export const ISSUE_CODES = Object.freeze({
  EMPTY_DOCUMENT: 'EMPTY_DOCUMENT',
  MISSING_SECTIONS: 'MISSING_SECTIONS',
  ORPHAN_SOURCE: 'ORPHAN_SOURCE',
  MALFORMED_RECORD: 'MALFORMED_RECORD',
  TRAILING_HEADLINE: 'TRAILING_HEADLINE',
  MISSING_TITLE: 'MISSING_TITLE',
  MISSING_UPDATE_TIME: 'MISSING_UPDATE_TIME',
  MISSING_SECTION: 'MISSING_SECTION',
  NO_RECORDS: 'NO_RECORDS',
  TOO_MANY_RECORDS: 'TOO_MANY_RECORDS',
  TOO_MANY_FILES: 'TOO_MANY_FILES',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  EMPTY_HEADLINE: 'EMPTY_HEADLINE',
  INVALID_SOURCE_URL: 'INVALID_SOURCE_URL',
  CONFIG_FORMAT: 'CONFIG_FORMAT',
  UNKNOWN_CONFIG_KEY: 'UNKNOWN_CONFIG_KEY',
  DUPLICATE_CONFIG_KEY: 'DUPLICATE_CONFIG_KEY',
  MISSING_REQUIRED_CONFIG: 'MISSING_REQUIRED_CONFIG',
  INVALID_CONFIG_TYPE: 'INVALID_CONFIG_TYPE',
  INVALID_CONFIG_JSON: 'INVALID_CONFIG_JSON',
  MISSING_CONFIG_PATH: 'MISSING_CONFIG_PATH',
  CONFIG_READ_FAILED: 'CONFIG_READ_FAILED',
  ERROR: 'ERROR',
});

/**
 * Create a ValidationIssue contract value.
 * @param {string} code
 * @param {string} file
 * @param {string} message
 * @param {number|null} [line]
 */
export function createIssue(code, file, message, line = null) {
  return { code, file, line, message };
}
