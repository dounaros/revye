/**
 * Unit tests for utility helpers: text normalization, I/O capture,
 * atomic writes, retry scheduling, logging and workflow state validation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  normalizeNewlines,
  splitLines,
  readLabeledLine,
  escapeMarkdownCell,
  resolveIo,
  writeLines,
  atomicWriteFile,
  cleanupPath,
  runCleanup,
} from '../../src/utils/index.mjs';
import {
  DEFAULT_RETRY_POLICY,
  resolveRetryPolicy,
  backoffDelay,
  assertNotAborted,
  retryAsync,
} from '../../src/core/retry.mjs';
import {
  LOG_LEVELS,
  DEFAULT_LOG_LEVEL,
  REDACTED_KEYS,
  normalizeLogLevel,
  sanitizeLogValue,
  createMemorySink,
  createLogger,
} from '../../src/logging/index.mjs';
import {
  STATE_VERSION,
  TERMINAL_STATUSES,
  RUNNING_STATUSES,
  assertValidState,
  createRunState,
} from '../../src/workflows/state.mjs';
import {
  ERROR_CODES,
  ExternalIoError,
  InputError,
  RevyeError,
} from '../../src/errors/index.mjs';
import { assertErrorCode, withTempDir } from '../harness.mjs';
import { createCaptureIo, createMockLogger, createFlakyOperation } from '../mocks/index.mjs';
