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

test('normalizeNewlines and splitLines handle CRLF, CR, LF and trailing newlines', () => {
  assert.equal(normalizeNewlines('a\r\nb\rc\nd'), 'a\nb\nc\nd');
  assert.deepEqual(splitLines('a\r\nb\r\n'), ['a', 'b']);
  assert.deepEqual(splitLines('a\nb'), ['a', 'b']);
  assert.deepEqual(splitLines(''), []);
  assert.deepEqual(splitLines('\n'), ['']);
});

test('readLabeledLine extracts trimmed values and ignores mismatched prefixes', () => {
  const lines = ['', '更新时间： 09-24 00:22(UTC+8) ', '栏目：Column'];
  assert.equal(readLabeledLine(lines, 1, '更新时间：'), '09-24 00:22(UTC+8)');
  assert.equal(readLabeledLine(lines, 2, '更新时间：'), '');
  assert.equal(readLabeledLine(lines, 99, '更新时间：'), '');
});

test('escapeMarkdownCell escapes pipes, newlines and surrounding whitespace', () => {
  assert.equal(escapeMarkdownCell(' a | b '), 'a \\| b');
  assert.equal(escapeMarkdownCell('line1\r\nline2'), 'line1 line2');
  assert.equal(escapeMarkdownCell(42), '42');
  assert.equal(escapeMarkdownCell(null), 'null');
});

test('resolveIo and writeLines validate writers and emit line-terminated chunks', () => {
  const { stdout, stderr, io } = createCaptureIo();
  assert.equal(resolveIo(io).stdout, stdout);
  assert.throws(() => resolveIo(null), TypeError);
  assert.throws(() => resolveIo({ stdout: {}, stderr }), TypeError);
  writeLines(stdout, ['one', 'two']);
  assert.equal(stdout.text(), 'one\ntwo\n');
  assert.deepEqual(stdout.lines(), ['one', 'two']);
});

test('atomicWriteFile writes UTF-8 content and supports overwrite', async () => {
  await withTempDir(async (dir) => {
    const target = path.join(dir, 'nested', 'out.md');
    const first = await atomicWriteFile(target, '第一版\n', { logger: createMockLogger() });
    assert.equal(first.bytes, Buffer.byteLength('第一版\n', 'utf8'));
    assert.equal(first.createdDir, true);
    assert.equal(await fs.readFile(target, 'utf8'), '第一版\n');
    const second = await atomicWriteFile(target, '第二版\n');
    assert.equal(await fs.readFile(target, 'utf8'), '第二版\n');
    assert.notEqual(second.tempPath, first.tempPath);
  });
});
