/**
 * Unit tests for the strict configuration contract:
 * defaults, schema, alias normalization, bounds, JSON/file parsing and discovery.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  DEFAULT_CORPUS_LIMITS,
  DEFAULT_CONFIG_FILE,
  CONFIG_SCHEMA,
  CONFIG_KEY_ALIASES,
  CONFIG_FIELD_NAMES,
  CLI_OPTION_MAP,
  CONFIG_NAMING,
  REQUIRED_CONFIG_FIELDS,
  NUMERIC_CONFIG_FIELDS,
  schemaField,
  ConfigError,
  parseConfig,
  resolveConfig,
  parseConfigText,
  loadConfigFile,
  discoverConfig,
  wrapConfigError,
} from '../../src/config/index.mjs';
import { ERROR_CODES, ExternalIoError } from '../../src/errors/index.mjs';
import { assertErrorCode, withTempDir, writeFixture } from '../harness.mjs';
import {
  validConfigJson,
  minimalConfigJson,
  invalidJsonText,
  unknownKeyConfig,
  duplicateKeyConfig,
  badTypeConfig,
  zeroBoundConfig,
  unsafeIntegerConfig,
  emptyRequiredConfig,
  nonObjectConfig,
  expectedValidConfig,
} from '../fixtures/configs.mjs';

test('DEFAULT_CONFIG is frozen and matches schema defaults and naming rules', () => {
  assert.equal(Object.isFrozen(DEFAULT_CONFIG), true);
  assert.deepEqual(Object.keys(DEFAULT_CONFIG), [...CONFIG_FIELD_NAMES]);
  for (const [key, field] of Object.entries(CONFIG_SCHEMA)) {
    assert.equal(field.default, DEFAULT_CONFIG[key], `default mismatch for ${key}`);
  }
  assert.equal(DEFAULT_CONFIG.maxFiles, DEFAULT_CORPUS_LIMITS.maxFiles);
  assert.equal(DEFAULT_CONFIG.maxFileBytes, DEFAULT_CORPUS_LIMITS.maxFileBytes);
  assert.equal(DEFAULT_CONFIG.maxRecords, DEFAULT_CORPUS_LIMITS.maxRecords);
  assert.deepEqual([...REQUIRED_CONFIG_FIELDS], ['dir', 'out']);
  assert.equal(NUMERIC_CONFIG_FIELDS.length, 4);
  assert.equal(CONFIG_NAMING.configKeys, 'camelCase');
  assert.equal(CLI_OPTION_MAP['--max-files'], 'maxFiles');
  assert.equal(schemaField('maxFiles')?.min, 1);
  assert.equal(schemaField('nope'), null);
  assert.equal(CONFIG_KEY_ALIASES.output, 'out');
});

test('resolveConfig returns a frozen complete config from empty overrides', () => {
  const config = resolveConfig();
  assert.equal(Object.isFrozen(config), true);
  assert.deepEqual(config, DEFAULT_CONFIG);
});

test('parseConfigText normalizes aliases and trims strings from validConfigJson', () => {
  const config = parseConfigText(validConfigJson);
  assert.deepEqual(config, expectedValidConfig);
  assert.equal(Object.isFrozen(config), true);
});

test('parseConfigText treats blank text as default configuration', () => {
  assert.deepEqual(parseConfigText('   \n '), DEFAULT_CONFIG);
  assert.deepEqual(parseConfigText(minimalConfigJson), DEFAULT_CONFIG);
});

test('parseConfigText rejects non-string input and malformed JSON with INVALID_CONFIG_JSON', () => {
  assertErrorCode(assert, () => parseConfigText(null), ERROR_CODES.INVALID_CONFIG_JSON, ConfigError);
  const err = assertErrorCode(assert, () => parseConfigText(invalidJsonText), ERROR_CODES.INVALID_CONFIG_JSON, ConfigError);
  assert.ok(err.cause instanceof SyntaxError);
});

test('parseConfig rejects non-object raw values and non-object overrides', () => {
  assertErrorCode(assert, () => parseConfigText(nonObjectConfig), ERROR_CODES.CONFIG_FORMAT, ConfigError);
  assertErrorCode(assert, () => parseConfig([1, 2]), ERROR_CODES.CONFIG_FORMAT, ConfigError);
  assertErrorCode(assert, () => parseConfig({}, null), ERROR_CODES.CONFIG_FORMAT, ConfigError);
  assertErrorCode(assert, () => resolveConfig('nope'), ERROR_CODES.CONFIG_FORMAT, ConfigError);
});

test('parseConfig accepts null/undefined raw as base overrides', () => {
  assert.deepEqual(parseConfig(null, { dir: 'data' }), { ...DEFAULT_CONFIG, dir: 'data' });
  assert.deepEqual(parseConfig(undefined, { maxIssues: 3 }), { ...DEFAULT_CONFIG, maxIssues: 3 });
});

test('parseConfig reports unknown keys with UNKNOWN_CONFIG_KEY and field context', () => {
  const err = assertErrorCode(assert, () => parseConfig(unknownKeyConfig), ERROR_CODES.UNKNOWN_CONFIG_KEY, ConfigError);
  assert.equal(err.field, 'unexpected');
  assert.match(err.toDiagnostic(), /field=unexpected/);
});

test('parseConfig reports canonical duplicates including alias collisions', () => {
  const err = assertErrorCode(assert, () => parseConfigText(duplicateKeyConfig), ERROR_CODES.DUPLICATE_CONFIG_KEY, ConfigError);
  assert.equal(err.field, 'maxFiles');
  assertErrorCode(assert, () => parseConfig({ output: 'a.md', out: 'b.md' }), ERROR_CODES.DUPLICATE_CONFIG_KEY, ConfigError);
});

test('parseConfig enforces string types and numeric positive safe integer bounds', () => {
  assertErrorCode(assert, () => parseConfig({ maxFiles: badTypeConfig.maxFiles }), ERROR_CODES.INVALID_CONFIG_TYPE, ConfigError);
  assertErrorCode(assert, () => parseConfig({ dir: 42 }), ERROR_CODES.INVALID_CONFIG_TYPE, ConfigError);
  assertErrorCode(assert, () => parseConfig(zeroBoundConfig), ERROR_CODES.INVALID_CONFIG_TYPE, ConfigError);
  assertErrorCode(assert, () => parseConfig(unsafeIntegerConfig), ERROR_CODES.INVALID_CONFIG_TYPE, ConfigError);
  assertErrorCode(assert, () => parseConfig({ maxIssues: 1.5 }), ERROR_CODES.INVALID_CONFIG_TYPE, ConfigError);
  assertErrorCode(assert, () => parseConfig({ maxRecords: Infinity }), ERROR_CODES.INVALID_CONFIG_TYPE, ConfigError);
});

test('resolveConfig rejects empty required string fields', () => {
  const err = assertErrorCode(assert, () => resolveConfig(emptyRequiredConfig), ERROR_CODES.MISSING_REQUIRED_CONFIG, ConfigError);
  assert.equal(err.field, 'dir');
  assertErrorCode(assert, () => parseConfig({ out: '  ' }), ERROR_CODES.MISSING_REQUIRED_CONFIG, ConfigError);
});

test('loadConfigFile parses a JSON fixture and validates the path argument', async () => {
  await assertErrorCode(assert, () => loadConfigFile(''), ERROR_CODES.MISSING_CONFIG_PATH, ConfigError);
  await assertErrorCode(assert, () => loadConfigFile(null), ERROR_CODES.MISSING_CONFIG_PATH, ConfigError);
  await withTempDir(async (dir) => {
    const file = await writeFixture(dir, 'revye.config.json', validConfigJson);
    const config = await loadConfigFile(file);
    assert.deepEqual(config, expectedValidConfig);
    await assert.rejects(
      () => loadConfigFile(path.join(dir, 'missing.json')),
      (error) => error instanceof ExternalIoError && error.code === ERROR_CODES.CONFIG_READ_FAILED,
    );
  });
});

test('discoverConfig returns defaults when file is absent and loads file when present', async () => {
  await assertErrorCode(assert, () => discoverConfig(''), ERROR_CODES.MISSING_REQUIRED_CONFIG, ConfigError);
  await assertErrorCode(assert, () => discoverConfig('.', ''), ERROR_CODES.MISSING_REQUIRED_CONFIG, ConfigError);
  await withTempDir(async (dir) => {
    assert.deepEqual(await discoverConfig(dir), { ...DEFAULT_CONFIG, dir });
    assert.equal(DEFAULT_CONFIG_FILE, 'revye.config.json');
    await writeFixture(dir, DEFAULT_CONFIG_FILE, '{"maxIssues": 9}');
    const config = await discoverConfig(dir);
    assert.equal(config.maxIssues, 9);
    assert.equal(config.dir, dir);
  });
});

test('wrapConfigError preserves typed errors and normalizes arbitrary throws', () => {
  const original = new ConfigError(ERROR_CODES.UNKNOWN_CONFIG_KEY, 'bad key', 'foo');
  assert.equal(wrapConfigError(original), original);
  const wrapped = wrapConfigError(new Error('boom'), ERROR_CODES.CONFIG_FORMAT);
  assert.ok(wrapped instanceof ConfigError);
  assert.equal(wrapped.code, ERROR_CODES.CONFIG_FORMAT);
  assert.equal(wrapped.message, 'boom');
  assert.ok(wrapped.cause instanceof Error);
});
