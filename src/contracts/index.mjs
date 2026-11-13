/**
 * Shared domain contracts: canonical result shapes and record constructors.
 * Keeps return-value field names consistent across parser, validator and inventory.
 */
import { MISSING_TIME_LABEL, DEFAULT_CONFIG } from '../config/defaults.mjs';
import { InputError, ERROR_CODES } from '../errors/index.mjs';
import { createIssue } from './issues.mjs';

function requireString(value, parameter, { allowEmpty = true } = {}) {
  if (typeof value !== 'string') {
    throw new InputError(
      ERROR_CODES.INVALID_TYPE,
      `${parameter} must be a string`,
      parameter,
      { value },
    );
  }
  if (!allowEmpty && value.trim() === '') {
    throw new InputError(
      ERROR_CODES.MISSING_ARGUMENT,
      `${parameter} must be a non-empty string`,
      parameter,
    );
  }
  return value;
}

/** Create a SourceRecord contract value (1-based line). */
export function createSourceRecord(headline, url, line) {
  requireString(headline, 'headline');
  requireString(url, 'url');
  if (!Number.isSafeInteger(line) || line < 1) {
    throw new InputError(
      ERROR_CODES.INVALID_RANGE,
      'line must be a positive integer (1-based)',
      'line',
      { value: line },
    );
  }
  return { headline, url, line };
}

/** Create a CorpusDocument contract value. */
export function createCorpusDocument(fields) {
  if (fields === null || typeof fields !== 'object' || Array.isArray(fields)) {
    throw new InputError(ERROR_CODES.INVALID_TYPE, 'fields must be an object', 'fields');
  }
  const fileName = requireString(fields.fileName, 'fileName', { allowEmpty: false });
  if (!Array.isArray(fields.records)) {
    throw new InputError(ERROR_CODES.INVALID_TYPE, 'records must be an array', 'records');
  }
  if (!Array.isArray(fields.articleLines)) {
    throw new InputError(ERROR_CODES.INVALID_TYPE, 'articleLines must be an array', 'articleLines');
  }
  if (!Number.isSafeInteger(fields.lineCount) || fields.lineCount < 0) {
    throw new InputError(ERROR_CODES.INVALID_RANGE, 'lineCount must be a non-negative integer', 'lineCount');
  }
  return {
    fileName,
    title: requireString(fields.title, 'title'),
    updateTime: requireString(fields.updateTime, 'updateTime'),
    column: requireString(fields.column, 'column'),
    topic: requireString(fields.topic, 'topic'),
    articleLines: fields.articleLines,
    records: fields.records,
    crlf: Boolean(fields.crlf),
    lineCount: fields.lineCount,
  };
}

/** Create an empty InventoryReport accumulator with canonical field names. */
export function createInventoryReport(directory) {
  return {
    directory: requireString(directory, 'directory', { allowEmpty: false }),
    fileCount: 0,
    corpusFileCount: 0,
    files: [],
    nonCorpusFiles: [],
    totalBytes: 0,
    recordCount: 0,
    crlfCount: 0,
    updates: {},
    titles: new Set(),
    headlines: new Set(),
    urls: new Set(),
    issues: [],
    maxIssues: DEFAULT_CONFIG.maxIssues,
  };
}

/** Update a report accumulator with a parsed document. */
export function accumulateDocument(report, doc) {
  if (report === null || typeof report !== 'object' || !Array.isArray(report.files)) {
    throw new InputError(ERROR_CODES.INVALID_STATE, 'report must be an inventory report accumulator', 'report');
  }
  if (doc === null || typeof doc !== 'object' || !Array.isArray(doc.records)) {
    throw new InputError(ERROR_CODES.INVALID_TYPE, 'doc must be a CorpusDocument', 'doc');
  }
  report.files.push(doc);
  report.recordCount += doc.records.length;
  if (doc.crlf) report.crlfCount += 1;
  report.titles.add(doc.title);
  const timeKey = doc.updateTime || MISSING_TIME_LABEL;
  report.updates[timeKey] = (report.updates[timeKey] || 0) + 1;
  for (const record of doc.records) {
    report.headlines.add(record.headline);
    report.urls.add(record.url);
  }
}

/** Convert an InventoryReport into a JSON-serializable InventorySummary. */
export function summarizeReport(report) {
  if (report === null || typeof report !== 'object') {
    throw new InputError(ERROR_CODES.INVALID_TYPE, 'report must be an inventory report', 'report');
  }
  const rawMaxIssues = report.maxIssues ?? DEFAULT_CONFIG.maxIssues;
  const maxIssues = Number.isSafeInteger(rawMaxIssues) && rawMaxIssues >= 1
    ? rawMaxIssues
    : DEFAULT_CONFIG.maxIssues;
  return {
    directory: report.directory,
    fileCount: report.fileCount,
    corpusFileCount: report.corpusFileCount,
    nonCorpusFiles: report.nonCorpusFiles,
    totalBytes: report.totalBytes,
    recordCount: report.recordCount,
    crlfCount: report.crlfCount,
    distinctTitles: report.titles?.size ?? 0,
    distinctHeadlines: report.headlines?.size ?? 0,
    distinctUrls: report.urls?.size ?? 0,
    updates: Object.fromEntries(
      Object.entries(report.updates ?? {}).sort((a, b) => a[0].localeCompare(b[0])),
    ),
    issueCount: report.issues?.length ?? 0,
    issues: (report.issues ?? []).slice(0, maxIssues),
  };
}

export { createIssue };
