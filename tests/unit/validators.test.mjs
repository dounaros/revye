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
