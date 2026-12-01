/**
 * Unit tests for boundary validation: parse/validate contracts,
 * numeric limits, record shapes, document sections and error codes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORPUS_FILE_PATTERN,
  GITHUB_URL_PATTERN,
  HEADER_LINE,
  SECTION_PATTERN,
  DEFAULT_CORPUS_LIMITS,
  ISSUE_CODES,
  createIssue,
  createSourceRecord,
  createCorpusDocument,
  createInventoryReport,
  accumulateDocument,
  summarizeReport,
  parseCorpusDocument,
  resolveLimits,
  validateDocument,
} from '../../src/core/index.mjs';
import { InputError, ERROR_CODES } from '../../src/errors/index.mjs';
import { assertErrorCode } from '../harness.mjs';
import {
  makeCorpusDocument,
  makeCorpusDocumentObject,
  PARSE_ERROR_FIXTURES,
  FIXTURE_FILE,
  FIXTURE_URL,
} from '../fixtures/corpus.mjs';

test('pattern constants reject malformed corpus names and non-GitHub URLs', () => {
  assert.equal(CORPUS_FILE_PATTERN.test('aflou-43451.md'), true);
  assert.equal(CORPUS_FILE_PATTERN.test('aflou-4345.md'), false);
  assert.equal(CORPUS_FILE_PATTERN.test('aflo-43451.md'), false);
  assert.equal(CORPUS_FILE_PATTERN.test('Aflou-43451.md'), false);
  assert.equal(GITHUB_URL_PATTERN.test(FIXTURE_URL), true);
  assert.equal(GITHUB_URL_PATTERN.test('https://github.com/org/repo/commit/ae7c332'), true);
  assert.equal(GITHUB_URL_PATTERN.test('https://example.com/org/repo/blob/main/a.md'), false);
  assert.equal(GITHUB_URL_PATTERN.test('http://github.com/org/repo/blob/main/a.md'), false);
  assert.equal(SECTION_PATTERN.test('栏目：Column　主题：Topic'), true);
  assert.equal(HEADER_LINE.section, 4);
});

test('parseCorpusDocument extracts CRLF metadata, article lines and 1-based record lines', () => {
  const content = makeCorpusDocument({ records: 2 });
  const doc = parseCorpusDocument(content, FIXTURE_FILE);
  assert.equal(doc.fileName, FIXTURE_FILE);
  assert.equal(doc.crlf, true);
  assert.equal(doc.records.length, 2);
  assert.equal(doc.records[0].line, 16);
  assert.equal(doc.records[1].line, 19);
  assert.ok(doc.articleLines.includes('正文内容。'));
  assert.deepEqual(validateDocument(doc), []);
});

test('parseCorpusDocument handles LF files and defaults fileName', () => {
  const doc = parseCorpusDocument(makeCorpusDocument({ crlf: false, records: 1 }));
  assert.equal(doc.crlf, false);
  assert.equal(doc.fileName, '<unnamed>');
  assert.deepEqual(validateDocument(doc), []);
});

test('parseCorpusDocument maps each malformed input fixture to its canonical code', () => {
  assert.throws(() => parseCorpusDocument(null), TypeError);
  for (const [code, content] of Object.entries(PARSE_ERROR_FIXTURES)) {
    const err = assertErrorCode(assert, () => parseCorpusDocument(content, FIXTURE_FILE), code);
    assert.equal(err.fileName, FIXTURE_FILE);
    assert.ok(err.toDiagnostic().includes(FIXTURE_FILE));
  }
});

test('resolveLimits merges defaults and rejects invalid numeric bounds', () => {
  assert.deepEqual(resolveLimits(), DEFAULT_CORPUS_LIMITS);
  assert.deepEqual(resolveLimits({ maxRecords: 5 }), { ...DEFAULT_CORPUS_LIMITS, maxRecords: 5 });
  assert.throws(() => resolveLimits(null), TypeError);
  assert.throws(() => resolveLimits([]), TypeError);
  assert.throws(() => resolveLimits({ maxFiles: 0 }), RangeError);
  assert.throws(() => resolveLimits({ maxRecords: 1.2 }), RangeError);
  assert.throws(() => resolveLimits({ maxFileBytes: -1 }), RangeError);
  assert.throws(() => resolveLimits({ maxIssues: Number.MAX_SAFE_INTEGER + 1 }), RangeError);
});

test('validateDocument rejects non-document input', () => {
  assert.throws(() => validateDocument(null), TypeError);
  assert.throws(() => validateDocument({ records: 'nope' }), TypeError);
});

test('validateDocument reports missing metadata, no records and invalid URLs with line numbers', () => {
  const doc = makeCorpusDocumentObject({
    title: '',
    updateTime: '',
    column: '',
    topic: '',
    records: [{ headline: '', url: 'https://example.com/a.md', line: 16 }],
  });
  const issues = validateDocument(doc);
  assert.deepEqual(issues.map((i) => i.code), [
    ISSUE_CODES.MISSING_TITLE,
    ISSUE_CODES.MISSING_UPDATE_TIME,
    ISSUE_CODES.MISSING_SECTION,
    ISSUE_CODES.NO_RECORDS,
    ISSUE_CODES.EMPTY_HEADLINE,
    ISSUE_CODES.INVALID_SOURCE_URL,
  ].filter((code) => code !== ISSUE_CODES.NO_RECORDS));
  assert.equal(issues[0].line, HEADER_LINE.title + 1);
  assert.equal(issues[1].line, HEADER_LINE.updateTime + 1);
  assert.equal(issues[2].line, HEADER_LINE.section + 1);
  assert.equal(issues[4].line, 15);
  assert.equal(issues[5].line, 16);
  assert.ok(issues.every((issue) => issue.file === FIXTURE_FILE));
});

test('validateDocument reports NO_RECORDS and TOO_MANY_RECORDS at the boundary', () => {
  const empty = makeCorpusDocumentObject({ records: [] });
  assert.deepEqual(validateDocument(empty).map((i) => i.code), [ISSUE_CODES.NO_RECORDS]);

  const doc = makeCorpusDocumentObject({
    records: [
      { headline: 'A', url: FIXTURE_URL, line: 16 },
      { headline: 'B', url: FIXTURE_URL, line: 19 },
    ],
  });
  assert.deepEqual(validateDocument(doc, resolveLimits({ maxRecords: 2 })), []);
  assert.deepEqual(validateDocument(doc, resolveLimits({ maxRecords: 1 })).map((i) => i.code), [ISSUE_CODES.TOO_MANY_RECORDS]);
});

test('contract factories enforce types, ranges and required fields', () => {
  assertErrorCode(assert, () => createSourceRecord(1, FIXTURE_URL, 2), ERROR_CODES.INVALID_TYPE, InputError);
  assertErrorCode(assert, () => createSourceRecord('h', FIXTURE_URL, 0), ERROR_CODES.INVALID_RANGE, InputError);
  assertErrorCode(assert, () => createCorpusDocument({ ...makeCorpusDocumentObject(), fileName: ' ' }), ERROR_CODES.MISSING_ARGUMENT, InputError);
  assertErrorCode(assert, () => createCorpusDocument({ ...makeCorpusDocumentObject(), records: null }), ERROR_CODES.INVALID_TYPE, InputError);
  assertErrorCode(assert, () => createCorpusDocument({ ...makeCorpusDocumentObject(), lineCount: -1 }), ERROR_CODES.INVALID_RANGE, InputError);
  assertErrorCode(assert, () => createInventoryReport(''), ERROR_CODES.MISSING_ARGUMENT, InputError);
  assertErrorCode(assert, () => accumulateDocument({}, makeCorpusDocumentObject()), ERROR_CODES.INVALID_STATE, InputError);
  assertErrorCode(assert, () => summarizeReport(null), ERROR_CODES.INVALID_TYPE, InputError);
});

test('createIssue normalizes invalid line numbers', () => {
  assert.equal(createIssue('', 42, 'msg', 0).code, ERROR_CODES.ERROR);
  assert.equal(createIssue('NO_RECORDS', null, 'msg', 0).file, '<unnamed>');
  assert.equal(createIssue('NO_RECORDS', 'a.md', 'msg', 0).line, null);
  assert.equal(createIssue('NO_RECORDS', 'a.md', 'msg', 3).line, 3);
});

test('accumulateDocument and summarizeReport track distinct sets and cap issues', () => {
  const report = createInventoryReport('/tmp/corpus');
  report.maxIssues = 2;
  const doc = makeCorpusDocumentObject();
  accumulateDocument(report, doc);
  accumulateDocument(report, makeCorpusDocumentObject({ updateTime: '' }));
  const summary = summarizeReport(report);
  assert.equal(summary.recordCount, 2);
  assert.equal(summary.distinctTitles, 1);
  assert.equal(summary.distinctUrls, 1);
  assert.equal(summary.distinctHeadlines, 1);
  assert.equal(summary.updates['(missing)'], 1);
  assert.equal(summary.issueCount, 0);
  report.issues.push(createIssue('NO_RECORDS', FIXTURE_FILE, 'a'), createIssue('NO_RECORDS', FIXTURE_FILE, 'b'));
  const capped = summarizeReport(report);
  assert.equal(capped.issueCount, 2);
  assert.equal(capped.issues.length, 2);
  report.maxIssues = 1;
  assert.equal(summarizeReport(report).issues.length, 1);
});
