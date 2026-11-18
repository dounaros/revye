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

/** Map each code to its category and short description. */
export const ERROR_CODE_CATALOG = Object.freeze({
  // Input boundary violations
  INVALID_ARGUMENT: { category: ERROR_CATEGORIES.INPUT, description: 'Argument has an invalid type or value' },
  MISSING_ARGUMENT: { category: ERROR_CATEGORIES.INPUT, description: 'A required argument is missing' },
  INVALID_RANGE: { category: ERROR_CATEGORIES.INPUT, description: 'Numeric value is out of allowed bounds' },
  INVALID_TYPE: { category: ERROR_CATEGORIES.INPUT, description: 'Value has an unsupported type' },
  EMPTY_COLLECTION: { category: ERROR_CATEGORIES.INPUT, description: 'Collection must not be empty' },
  INVALID_STATE: { category: ERROR_CATEGORIES.STATE, description: 'Operation is invalid for the current state' },
  STALE_STATE: { category: ERROR_CATEGORIES.STATE, description: 'Persisted state no longer matches the expected version' },
  LOCK_CONFLICT: { category: ERROR_CATEGORIES.STATE, description: 'Concurrent operation holds the resource lock' },
  RETRY_EXHAUSTED: { category: ERROR_CATEGORIES.STATE, description: 'Bounded retry budget was exhausted' },
  OPERATION_ABORTED: { category: ERROR_CATEGORIES.STATE, description: 'Operation was cancelled before completion' },
  ROLLBACK_FAILED: { category: ERROR_CATEGORIES.STATE, description: 'Compensating rollback could not restore prior state' },

  // Configuration errors
  CONFIG_FORMAT: { category: ERROR_CATEGORIES.CONFIG, description: 'Configuration is not an object' },
  UNKNOWN_CONFIG_KEY: { category: ERROR_CATEGORIES.CONFIG, description: 'Unknown configuration key' },
  DUPLICATE_CONFIG_KEY: { category: ERROR_CATEGORIES.CONFIG, description: 'Duplicate canonical configuration key' },
  MISSING_REQUIRED_CONFIG: { category: ERROR_CATEGORIES.CONFIG, description: 'Required configuration value is missing' },
  INVALID_CONFIG_TYPE: { category: ERROR_CATEGORIES.CONFIG, description: 'Configuration value has invalid type or bound' },
  INVALID_CONFIG_JSON: { category: ERROR_CATEGORIES.CONFIG, description: 'Configuration text is not valid JSON' },
  MISSING_CONFIG_PATH: { category: ERROR_CATEGORIES.CONFIG, description: 'Configuration file path is missing' },
  CONFIG_READ_FAILED: { category: ERROR_CATEGORIES.CONFIG, description: 'Configuration file could not be read' },

  // Filesystem / external I/O errors
  DIRECTORY_READ_FAILED: { category: ERROR_CATEGORIES.IO, description: 'Corpus directory could not be read' },
  FILE_READ_FAILED: { category: ERROR_CATEGORIES.IO, description: 'Corpus file could not be read' },
  FILE_WRITE_FAILED: { category: ERROR_CATEGORIES.IO, description: 'Output file could not be written' },
  DIRECTORY_CREATE_FAILED: { category: ERROR_CATEGORIES.IO, description: 'Output directory could not be created' },
  ATOMIC_WRITE_FAILED: { category: ERROR_CATEGORIES.IO, description: 'Atomic file replacement could not be completed' },

  // Parsing errors
  EMPTY_DOCUMENT: { category: ERROR_CATEGORIES.PARSE, description: 'Corpus document has no content' },
  MISSING_SECTIONS: { category: ERROR_CATEGORIES.PARSE, description: 'Required sections are missing or out of order' },
  ORPHAN_SOURCE: { category: ERROR_CATEGORIES.PARSE, description: 'Source line without preceding headline' },
  MALFORMED_RECORD: { category: ERROR_CATEGORIES.PARSE, description: 'Headline not followed by a source line' },
  TRAILING_HEADLINE: { category: ERROR_CATEGORIES.PARSE, description: 'Headline at end of document without source' },

  // Validation issues
  MISSING_TITLE: { category: ERROR_CATEGORIES.VALIDATION, description: 'Document title is empty' },
  MISSING_UPDATE_TIME: { category: ERROR_CATEGORIES.VALIDATION, description: 'Document update time is empty' },
  MISSING_SECTION: { category: ERROR_CATEGORIES.VALIDATION, description: 'Column/topic header line is incomplete' },
  NO_RECORDS: { category: ERROR_CATEGORIES.VALIDATION, description: 'Document contains no source records' },
  TOO_MANY_RECORDS: { category: ERROR_CATEGORIES.VALIDATION, description: 'Document exceeds maxRecords' },
  TOO_MANY_FILES: { category: ERROR_CATEGORIES.VALIDATION, description: 'Directory exceeds maxFiles' },
  FILE_TOO_LARGE: { category: ERROR_CATEGORIES.VALIDATION, description: 'File exceeds maxFileBytes' },
  EMPTY_HEADLINE: { category: ERROR_CATEGORIES.VALIDATION, description: 'Source record has an empty headline' },
  INVALID_SOURCE_URL: { category: ERROR_CATEGORIES.VALIDATION, description: 'Source URL does not match GitHub pattern' },

  // Fallback
  ERROR: { category: ERROR_CATEGORIES.INTERNAL, description: 'Unclassified error' },
});

/** All canonical error codes (frozen array for documentation and tests). */
export const ERROR_CODES = Object.freeze(Object.fromEntries(
  Object.keys(ERROR_CODE_CATALOG).map((code) => [code, code]),
));

/** Return true when `code` is a registered canonical error code. */
export function isKnownErrorCode(code) {
  return typeof code === 'string' && Object.hasOwn(ERROR_CODE_CATALOG, code);
}

/** Return catalogue metadata for a code, falling back to ERROR. */
export function errorCodeInfo(code) {
  return ERROR_CODE_CATALOG[code] ?? ERROR_CODE_CATALOG.ERROR;
}
