/**
 * Unit tests for the error-code catalogue, typed error hierarchy,
 * context propagation, diagnostics and error-to-code mapping.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERROR_CATEGORIES,
  ERROR_CODE_CATALOG,
  ERROR_CODES,
  isKnownErrorCode,
  errorCodeInfo,
  RevyeError,
  ConfigError,
  CorpusError,
  InputError,
  ExternalIoError,
  errorCode,
  toRevyeError,
  RETRYABLE_CODES,
  isRetryableCode,
} from '../../src/errors/index.mjs';
import { assertErrorCode } from '../harness.mjs';
