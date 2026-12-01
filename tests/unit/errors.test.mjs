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

test('error catalogue codes are UPPER_SNAKE_CASE with category and description', () => {
  assert.equal(Object.isFrozen(ERROR_CODES), true);
  assert.equal(Object.isFrozen(ERROR_CODE_CATALOG), true);
  for (const [code, info] of Object.entries(ERROR_CODE_CATALOG)) {
    assert.equal(ERROR_CODES[code], code);
    assert.match(code, /^[A-Z][A-Z0-9_]*$/);
    assert.ok(Object.values(ERROR_CATEGORIES).includes(info.category));
    assert.ok(info.description.length > 0);
    assert.equal(isKnownErrorCode(code), true);
  }
  assert.equal(isKnownErrorCode('NOT_A_CODE'), false);
  assert.equal(isKnownErrorCode(null), false);
  assert.equal(errorCodeInfo('NOT_A_CODE').category, ERROR_CATEGORIES.INTERNAL);
  assert.equal(errorCodeInfo(ERROR_CODES.MISSING_ARGUMENT), ERROR_CODE_CATALOG.MISSING_ARGUMENT);
});

test('typed error hierarchy carries canonical codes, context and timestamps', () => {
  const base = new RevyeError(ERROR_CODES.INVALID_STATE, 'bad state', { operation: 'run', retryable: true });
  assert.ok(base instanceof Error);
  assert.equal(base.name, 'RevyeError');
  assert.equal(base.code, ERROR_CODES.INVALID_STATE);
  assert.equal(base.operation, 'run');
  assert.equal(base.retryable, true);
  assert.ok(Number.isFinite(Date.parse(base.timestamp)));
  assert.equal(new RevyeError('UNREGISTERED', 'x').code, ERROR_CODES.ERROR);

  const config = new ConfigError(ERROR_CODES.UNKNOWN_CONFIG_KEY, 'unknown key', 'foo');
  const corpus = new CorpusError(ERROR_CODES.MALFORMED_RECORD, 'a.md', 'bad pair', { line: 12 });
  const input = new InputError(ERROR_CODES.INVALID_RANGE, 'out of range', 'maxFiles');
  const cause = new Error('ENOENT');
  const io = new ExternalIoError(ERROR_CODES.CONFIG_READ_FAILED, 'cannot read', '/tmp/c.json', cause);
  assert.ok(config instanceof RevyeError);
  assert.ok(corpus instanceof RevyeError);
  assert.ok(input instanceof RevyeError);
  assert.ok(io instanceof RevyeError);
  assert.equal(config.field, 'foo');
  assert.equal(corpus.line, 12);
  assert.equal(input.parameter, 'maxFiles');
  assert.equal(io.path, '/tmp/c.json');
  assert.equal(io.cause, cause);
  assert.match(io.message, /ENOENT/);
});

test('toDiagnostic and toJSON expose stable fields and JSON-safe context', () => {
  const circular = { name: 'loop' };
  circular.self = circular;
  const err = new CorpusError(ERROR_CODES.FILE_TOO_LARGE, 'a.md', 'too large', {
    operation: 'scan',
    line: 4,
    context: { circular, missing: undefined, list: [1, 2] },
    cause: new Error('disk'),
  });
  const diagnostic = err.toDiagnostic();
  assert.match(diagnostic, /^\[FILE_TOO_LARGE\] a.md: too large/);
  assert.match(diagnostic, /operation=scan/);
  assert.match(diagnostic, /file=a.md/);
  assert.match(diagnostic, /line=4/);

  const json = err.toJSON();
  assert.equal(json.name, 'CorpusError');
  assert.equal(json.code, ERROR_CODES.FILE_TOO_LARGE);
  assert.equal(json.fileName, 'a.md');
  assert.equal(json.line, 4);
  assert.equal(json.context.circular.self, '[truncated]');
  assert.equal(json.cause.code, ERROR_CODES.ERROR);
  assert.doesNotThrow(() => JSON.stringify(json));
});

test('withContext preserves subclass and merges diagnostic context', () => {
  const config = new ConfigError(ERROR_CODES.INVALID_CONFIG_TYPE, '"maxFiles" must be an integer', 'maxFiles');
  const mergedConfig = config.withContext({ operation: 'parseConfig' });
  assert.ok(mergedConfig instanceof ConfigError);
  assert.equal(mergedConfig.field, 'maxFiles');
  assert.equal(mergedConfig.operation, 'parseConfig');

  const corpus = new CorpusError(ERROR_CODES.MALFORMED_RECORD, 'a.md', 'a.md: bad pair');
  const mergedCorpus = corpus.withContext({ line: 9, operation: 'parse' });
  assert.ok(mergedCorpus instanceof CorpusError);
  assert.equal(mergedCorpus.line, 9);
  assert.equal(mergedCorpus.message, 'a.md: bad pair');

  const input = new InputError(ERROR_CODES.INVALID_RANGE, 'bad', 'maxFiles').withContext({ value: 0 });
  assert.ok(input instanceof InputError);
  assert.equal(input.parameter, 'maxFiles');
  assert.equal(input.context.value, 0);

  const io = new ExternalIoError(ERROR_CODES.FILE_WRITE_FAILED, 'write failed', '/tmp/a', new Error('EACCES'))
    .withContext({ operation: 'atomicWriteFile' });
  assert.ok(io instanceof ExternalIoError);
  assert.equal(io.path, '/tmp/a');
  assert.equal(io.operation, 'atomicWriteFile');
});

test('errorCode extracts canonical codes from typed errors and plain objects', () => {
  assert.equal(errorCode(new ConfigError(ERROR_CODES.CONFIG_FORMAT, 'bad')), ERROR_CODES.CONFIG_FORMAT);
  assert.equal(errorCode({ code: ERROR_CODES.LOCK_CONFLICT }), ERROR_CODES.LOCK_CONFLICT);
  assert.equal(errorCode({ code: 'CUSTOM_UNKNOWN' }), ERROR_CODES.ERROR);
  assert.equal(errorCode(new Error('plain')), ERROR_CODES.ERROR);
  assert.equal(errorCode('string'), ERROR_CODES.ERROR);
  assert.equal(errorCode(null), ERROR_CODES.ERROR);
});

test('toRevyeError wraps unknown throws and preserves typed errors', () => {
  const typed = new InputError(ERROR_CODES.MISSING_ARGUMENT, 'missing', 'dir');
  assert.equal(toRevyeError(typed), typed);
  const withContext = toRevyeError(typed, ERROR_CODES.ERROR, { operation: 'parse' });
  assert.equal(withContext.operation, 'parse');
  assert.equal(withContext.code, ERROR_CODES.MISSING_ARGUMENT);

  const wrapped = toRevyeError(new Error('slow disk'), ERROR_CODES.FILE_READ_FAILED);
  assert.equal(wrapped.code, ERROR_CODES.FILE_READ_FAILED);
  assert.equal(wrapped.retryable, true);
  assert.equal(toRevyeError('boom', ERROR_CODES.INVALID_ARGUMENT).message, 'boom');
  const custom = toRevyeError({ code: ERROR_CODES.STALE_STATE, message: 'old version' });
  assert.equal(custom.code, ERROR_CODES.STALE_STATE);
});

test('RETRYABLE_CODES classify only transient I/O and state contention codes', () => {
  assert.equal(RETRYABLE_CODES.includes(ERROR_CODES.FILE_READ_FAILED), true);
  assert.equal(RETRYABLE_CODES.includes(ERROR_CODES.ATOMIC_WRITE_FAILED), true);
  assert.equal(RETRYABLE_CODES.includes(ERROR_CODES.LOCK_CONFLICT), true);
  assert.equal(RETRYABLE_CODES.includes(ERROR_CODES.CONFIG_READ_FAILED), true);
  assert.equal(isRetryableCode(ERROR_CODES.INVALID_CONFIG_TYPE), false);
  assert.equal(isRetryableCode(ERROR_CODES.MISSING_SECTIONS), false);
  assert.equal(isRetryableCode('UNKNOWN'), false);
  assertErrorCode(assert, () => toRevyeError(null), ERROR_CODES.ERROR, RevyeError);
});
