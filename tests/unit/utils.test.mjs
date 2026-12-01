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

test('atomicWriteFile validates inputs and cleans up temp files on failure', async () => {
  await assertErrorCode(
    assert,
    () => atomicWriteFile(' ', 'x'),
    ERROR_CODES.FILE_WRITE_FAILED,
    ExternalIoError,
  );
  assert.throws(() => atomicWriteFile('out.md', 123), TypeError);
  await withTempDir(async (dir) => {
    // A directory at the target path makes rename fail with EISDIR/EPERM.
    const blocked = path.join(dir, 'blocked.md');
    await fs.mkdir(blocked);
    const logger = createMockLogger();
    await assert.rejects(
      () => atomicWriteFile(blocked, 'content', { logger, retryPolicy: { maxAttempts: 1 } }),
      (error) => error instanceof RevyeError && error.code === ERROR_CODES.ATOMIC_WRITE_FAILED,
    );
    const temps = (await fs.readdir(dir)).filter((name) => name.endsWith('.tmp'));
    assert.deepEqual(temps, []);
    assert.ok(logger.calls.some((c) => c.method === 'logError'));
  });
});

test('cleanupPath and runCleanup capture failures without masking the primary error', async () => {
  assert.equal(await cleanupPath(''), false);
  await withTempDir(async (dir) => {
    const file = path.join(dir, 'tmp.txt');
    await fs.writeFile(file, 'x', 'utf8');
    assert.equal(await cleanupPath(file), true);
    assert.equal(await cleanupPath(file), true);
  });
  const logger = createMockLogger();
  assert.deepEqual(await runCleanup(undefined, logger), { ok: true, skipped: true });
  const failed = await runCleanup(() => { throw new Error('cleanup boom'); }, logger, { stage: 'test' });
  assert.equal(failed.ok, false);
  assert.equal(failed.error.message, 'cleanup boom');
  assert.ok(logger.calls.some((c) => c.method === 'warn'));
});

test('resolveRetryPolicy and backoffDelay enforce bounds with deterministic jitter=0', () => {
  assert.deepEqual(resolveRetryPolicy(), DEFAULT_RETRY_POLICY);
  assert.equal(Object.isFrozen(resolveRetryPolicy({ maxAttempts: 2 })), true);
  assert.throws(() => resolveRetryPolicy(null), TypeError);
  assert.throws(() => resolveRetryPolicy({ maxAttempts: 0 }), RangeError);
  assert.throws(() => resolveRetryPolicy({ maxAttempts: 11 }), RangeError);
  assert.throws(() => resolveRetryPolicy({ baseDelayMs: -1 }), RangeError);
  assert.throws(() => resolveRetryPolicy({ maxDelayMs: 1, baseDelayMs: 10 }), RangeError);
  assert.throws(() => resolveRetryPolicy({ factor: 0.5 }), RangeError);
  assert.throws(() => resolveRetryPolicy({ jitter: 2 }), RangeError);
  const policy = resolveRetryPolicy({ baseDelayMs: 10, factor: 2, maxDelayMs: 25, jitter: 0 });
  assert.equal(backoffDelay(1, policy), 10);
  assert.equal(backoffDelay(2, policy), 20);
  assert.equal(backoffDelay(3, policy), 25);
});

test('retryAsync retries transient codes, emits events and exhausts the budget', async () => {
  const flaky = createFlakyOperation(
    new RevyeError(ERROR_CODES.FILE_READ_FAILED, 'temporary', { retryable: true }),
    2,
    'recovered',
  );
  const events = [];
  const value = await retryAsync(flaky.fn, {
    policy: { maxAttempts: 3, baseDelayMs: 0, jitter: 0 },
    operation: 'readFixture',
    logger: createMockLogger(),
    onRetry: (event) => events.push(event),
  });
  assert.equal(value, 'recovered');
  assert.equal(flaky.attempts(), 3);
  assert.equal(events.length, 2);
  assert.deepEqual(events.map((e) => e.nextAttempt), [2, 3]);
  assert.ok(events.every((e) => e.code === ERROR_CODES.FILE_READ_FAILED));

  const permanent = createFlakyOperation(new RevyeError(ERROR_CODES.INVALID_CONFIG_TYPE, 'bad'), 5);
  const err = await assert.rejects(
    () => retryAsync(permanent.fn, { policy: { maxAttempts: 3, baseDelayMs: 0 } }),
    (e) => e instanceof RevyeError && e.code === ERROR_CODES.INVALID_CONFIG_TYPE,
  );
  assert.equal(permanent.attempts(), 1);
  assert.equal(err.attempts, 1);

  const exhausted = createFlakyOperation(new RevyeError(ERROR_CODES.FILE_WRITE_FAILED, 'disk'), 5);
  const final = await assert.rejects(
    () => retryAsync(exhausted.fn, { policy: { maxAttempts: 2, baseDelayMs: 0 }, operation: 'write' }),
    (e) => e instanceof RevyeError && e.code === ERROR_CODES.RETRY_EXHAUSTED,
  );
  assert.equal(exhausted.attempts(), 2);
  assert.equal(final.operation, 'write');
  assert.throws(() => retryAsync('not-a-function'), TypeError);
});

test('assertNotAborted and retryAsync honor AbortSignal', async () => {
  const controller = new AbortController();
  controller.abort();
  assertErrorCode(
    assert,
    () => assertNotAborted(controller.signal, 'load'),
    ERROR_CODES.OPERATION_ABORTED,
    RevyeError,
  );
  await assert.rejects(
    () => retryAsync(async () => 'never', { signal: controller.signal }),
    (e) => e.code === ERROR_CODES.OPERATION_ABORTED,
  );
});

test('normalizeLogLevel and sanitizeLogValue redact secrets and bound recursion', () => {
  assert.equal(normalizeLogLevel('WARN'), 'warn');
  assert.equal(normalizeLogLevel('verbose'), DEFAULT_LOG_LEVEL);
  assert.equal(normalizeLogLevel(null), DEFAULT_LOG_LEVEL);
  assert.deepEqual(Object.keys(LOG_LEVELS), ['debug', 'info', 'warn', 'error']);
  assert.ok(REDACTED_KEYS.includes('authorization'));

  const circular = { token: 'secret-value', nested: { api_key: 'abc' } };
  circular.self = circular;
  const safe = sanitizeLogValue(circular);
  assert.equal(safe.token, '[REDACTED]');
  assert.equal(safe.nested.api_key, '[REDACTED]');
  assert.equal(safe.self, '[truncated]');
  assert.equal(sanitizeLogValue('x'.repeat(3000)).length, 2000);
  assert.equal(sanitizeLogValue(Number.NaN), 'NaN');
  assert.equal(sanitizeLogValue(10n), '10');
});

test('createLogger filters by level, attaches context and propagates correlationId to children', () => {
  const sink = createMemorySink();
  const logger = createLogger({
    level: 'warn',
    sink,
    correlationId: 'corr-1',
    operation: 'sync',
    baseContext: { component: 'unit' },
  });
  assert.equal(logger.debug('hidden'), null);
  assert.equal(logger.info('hidden'), null);
  assert.equal(sink.records.length, 0);
  logger.warn('visible', { path: 'a.md' }, new RevyeError(ERROR_CODES.FILE_READ_FAILED, 'read failed'));
  assert.equal(sink.records.length, 1);
  assert.equal(sink.records[0].level, 'warn');
  assert.equal(sink.records[0].correlationId, 'corr-1');
  assert.equal(sink.records[0].component, 'unit');
  assert.equal(sink.records[0].error.code, ERROR_CODES.FILE_READ_FAILED);

  const child = logger.child({ operation: 'child-op', context: { runId: 'run-1' } });
  child.error('child failed');
  assert.equal(sink.records[1].correlationId, 'corr-1');
  assert.equal(sink.records[1].operation, 'child-op');
  assert.equal(sink.records[1].runId, 'run-1');
});

test('state validation enforces runId, version and status invariants', () => {
  assert.equal(STATE_VERSION, 1);
  assert.deepEqual([...TERMINAL_STATUSES], ['completed', 'failed', 'rolled_back']);
  assert.deepEqual([...RUNNING_STATUSES], ['pending', 'running', 'rolling_back']);
  const state = createRunState('run-1', { operation: 'sync', createdAt: '2026-12-03T00:00:00.000Z' });
  assert.equal(state.status, 'pending');
  assert.equal(state.version, 1);
  assert.equal(state.schemaVersion, STATE_VERSION);
  assert.equal(assertValidState(state), state);

  assertErrorCode(assert, () => createRunState(''), ERROR_CODES.MISSING_ARGUMENT, InputError);
  assertErrorCode(assert, () => assertValidState(null), ERROR_CODES.INVALID_STATE, InputError);
  assertErrorCode(assert, () => assertValidState({ ...state, runId: ' ' }), ERROR_CODES.MISSING_ARGUMENT, InputError);
  assertErrorCode(assert, () => assertValidState({ ...state, version: 0 }), ERROR_CODES.INVALID_RANGE, InputError);
  assertErrorCode(assert, () => assertValidState({ ...state, status: '' }), ERROR_CODES.MISSING_ARGUMENT, InputError);
});
