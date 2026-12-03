/** Structural validation rules for parsed corpus documents. */
import { DEFAULT_CORPUS_LIMITS } from '../config/defaults.mjs';
import { GITHUB_URL_PATTERN, HEADER_LINE } from '../utils/constants.mjs';
import { ISSUE_CODES, createIssue } from '../contracts/issues.mjs';

/** Resolve limits against the canonical defaults, validating numeric bounds. */
export function resolveLimits(limits = {}) {
  if (limits === null || typeof limits !== 'object' || Array.isArray(limits)) {
    throw new TypeError('limits must be an object');
  }
  const resolved = { ...DEFAULT_CORPUS_LIMITS, ...limits };
  for (const [key, value] of Object.entries(resolved)) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new RangeError(`limits.${key} must be a positive safe integer`);
    }
  }
  return Object.freeze(resolved);
}

export function validateDocument(doc, limits = DEFAULT_CORPUS_LIMITS) {
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.records)) {
    throw new TypeError('doc must be a CorpusDocument with records array');
  }
  const issues = [];
  const add = (code, message, line) => issues.push(createIssue(code, doc.fileName, message, line));

  if (!doc.title) add(ISSUE_CODES.MISSING_TITLE, 'missing title', HEADER_LINE.title + 1);
  if (!doc.updateTime) add(ISSUE_CODES.MISSING_UPDATE_TIME, 'missing 更新时间', HEADER_LINE.updateTime + 1);
  if (!doc.column || !doc.topic) add(ISSUE_CODES.MISSING_SECTION, 'missing 栏目/主题 line', HEADER_LINE.section + 1);
  if (doc.records.length === 0) add(ISSUE_CODES.NO_RECORDS, 'document has no source records', null);
  if (doc.records.length > limits.maxRecords) {
    add(ISSUE_CODES.TOO_MANY_RECORDS, `expected at most ${limits.maxRecords} records`, null);
  }

  for (const record of doc.records) {
    if (!record.headline) add(ISSUE_CODES.EMPTY_HEADLINE, 'empty headline', record.line - 1);
    if (!GITHUB_URL_PATTERN.test(record.url)) {
      add(ISSUE_CODES.INVALID_SOURCE_URL, `unexpected source URL: ${record.url}`, record.line);
    }
  }
  return issues;
}
