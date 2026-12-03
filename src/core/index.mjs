/** Public domain API: parsing, validation, inventory and map rendering. */
export {
  CORPUS_FILE_PATTERN,
  SOURCE_PREFIX,
  GITHUB_URL_PATTERN,
  SECTION_PATTERN,
  UPDATE_TIME_PREFIX,
  EOF_MARKER,
  HEADER_LINE,
  SECTION_LABELS,
  DEFAULT_CORPUS_LIMITS,
  DEFAULT_MAP_OUTPUT,
  MISSING_TIME_LABEL,
} from '../utils/constants.mjs';
export * from '../config/index.mjs';
export { ISSUE_CODES, createIssue } from '../contracts/issues.mjs';
export {
  createSourceRecord,
  createCorpusDocument,
  createInventoryReport,
  accumulateDocument,
  summarizeReport,
} from '../contracts/index.mjs';
export { CorpusError, errorCode } from './errors.mjs';
export { parseCorpusDocument } from './parser.mjs';
export { resolveLimits, validateDocument } from './validator.mjs';
export { inventoryCorpus, summarizeReport } from './inventory.mjs';
export { OWNERSHIP_TABLE, renderRepositoryMap } from './ownership.mjs';
