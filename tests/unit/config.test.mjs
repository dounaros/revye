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
