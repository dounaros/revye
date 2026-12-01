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
